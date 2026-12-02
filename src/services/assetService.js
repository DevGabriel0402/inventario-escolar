import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { codeToKey } from '../utils/formatters.js';
import { logAudit } from './auditService.js';

const COL = 'assets';
const CODES = 'assetCodes';

export async function listAssets() {
  const q = query(collection(db, COL), orderBy('name', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getAsset(id) {
  const snap = await getDoc(doc(db, COL, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

function buildAssetFields(data) {
  return {
    code: String(data.code || '').trim(),
    name: String(data.name || '').trim(),
    description: String(data.description || '').trim(),
    categoryId: data.categoryId || null,
    responsible: String(data.responsible || '').trim(),
    conservationStatus: data.conservationStatus || 'bom',
    status: data.status || 'em_uso',
  };
}

export async function createAsset(data) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuário não autenticado.');

  const fields = buildAssetFields(data);
  const codeKey = codeToKey(fields.code);
  if (!codeKey || !/^[A-Z0-9._-]+$/.test(codeKey)) {
    throw new Error('Código patrimonial inválido.');
  }

  const codeRef = doc(db, CODES, codeKey);
  const existing = await getDoc(codeRef);
  if (existing.exists()) {
    throw new Error(`Já existe um patrimônio cadastrado com o código "${fields.code}".`);
  }

  const assetRef = doc(collection(db, COL));
  const payload = {
    ...fields,
    codeKey,
    locationId: data.locationId || null,
    lastMovementId: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(codeRef, { assetId: assetRef.id });
  batch.set(assetRef, payload);
  await batch.commit();

  await logAudit({
    action: 'CREATE',
    entity: 'assets',
    entityId: assetRef.id,
    description: `Patrimônio "${fields.name}" (código ${fields.code}) cadastrado.`,
  });

  return { id: assetRef.id, ...payload };
}

export async function updateAsset(id, data, previousAsset) {
  const fields = buildAssetFields(data);
  const newCodeKey = codeToKey(fields.code);
  if (!newCodeKey || !/^[A-Z0-9._-]+$/.test(newCodeKey)) {
    throw new Error('Código patrimonial inválido.');
  }

  const oldCodeKey = previousAsset?.codeKey || codeToKey(previousAsset?.code || '');
  const codeChanged = newCodeKey !== oldCodeKey;

  if (codeChanged) {
    const existing = await getDoc(doc(db, CODES, newCodeKey));
    if (existing.exists() && existing.data()?.assetId !== id) {
      throw new Error(`Já existe um patrimônio cadastrado com o código "${fields.code}".`);
    }
  }

  const batch = writeBatch(db);
  if (codeChanged) {
    if (oldCodeKey) batch.delete(doc(db, CODES, oldCodeKey));
    batch.set(doc(db, CODES, newCodeKey), { assetId: id });
  }

  // Localização só muda via movimentação para preservar histórico permanente
  batch.update(doc(db, COL, id), {
    ...fields,
    codeKey: newCodeKey,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  await logAudit({
    action: 'UPDATE',
    entity: 'assets',
    entityId: id,
    description: `Patrimônio "${fields.name}" (${fields.code}) atualizado.`,
  });
}

export async function deleteAsset(asset) {
  const codeKey = asset.codeKey || codeToKey(asset.code || '');
  const batch = writeBatch(db);
  batch.delete(doc(db, COL, asset.id));
  if (codeKey) batch.delete(doc(db, CODES, codeKey));
  await batch.commit();

  await logAudit({
    action: 'DELETE',
    entity: 'assets',
    entityId: asset.id,
    description: `Patrimônio "${asset.name}" (${asset.code}) excluído.`,
  });
}
