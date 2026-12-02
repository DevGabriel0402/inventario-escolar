import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { logAudit } from './auditService.js';

const COL = 'movements';

export async function listMovements() {
  const q = query(collection(db, COL), orderBy('date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listMovementsByAsset(assetId) {
  const q = query(
    collection(db, COL),
    where('assetId', '==', assetId),
    orderBy('date', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Transfere um patrimônio para uma nova sala em uma única operação atômica:
 * cria o registro permanente em /movements e atualiza locationId do patrimônio.
 */
export async function transferAsset({
  assetId,
  destinationLocationId,
  reason,
  observations = '',
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuário não autenticado.');
  if (!assetId) throw new Error('Selecione o patrimônio.');
  if (!destinationLocationId) throw new Error('Selecione a localização de destino.');
  if (!String(reason || '').trim()) throw new Error('Informe o motivo da movimentação.');

  const assetRef = doc(db, 'assets', assetId);
  const assetSnap = await getDoc(assetRef);
  if (!assetSnap.exists()) throw new Error('Patrimônio não encontrado.');

  const asset = assetSnap.data();
  if (asset.status === 'baixado') {
    throw new Error('Patrimônios baixados não podem ser transferidos.');
  }

  const originLocationId = asset.locationId ?? null;
  if (originLocationId === destinationLocationId) {
    throw new Error('A localização de destino deve ser diferente da localização atual.');
  }

  const movRef = doc(collection(db, COL));
  const payload = {
    assetId,
    originLocationId,
    destinationLocationId,
    reason: reason.trim(),
    responsibleUserId: uid,
    date: serverTimestamp(),
    observations: String(observations || '').trim(),
  };

  const batch = writeBatch(db);
  batch.set(movRef, payload);
  batch.update(assetRef, {
    locationId: destinationLocationId,
    lastMovementId: movRef.id,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  await logAudit({
    action: 'TRANSFER',
    entity: 'movements',
    entityId: movRef.id,
    description: `Patrimônio "${asset.name}" (${asset.code}) transferido. Motivo: ${payload.reason}`,
  });

  return { id: movRef.id, ...payload };
}
