import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { ACTIVE_MAINTENANCE } from '../utils/constants.js';
import { logAudit } from './auditService.js';

const COL = 'maintenance';

export async function listMaintenances() {
  const q = query(collection(db, COL), orderBy('openingDate', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listMaintenancesByAsset(assetId) {
  const q = query(
    collection(db, COL),
    where('assetId', '==', assetId),
    orderBy('openingDate', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function buildMaintenancePayload(data) {
  const cost =
    data.cost === '' || data.cost === null || data.cost === undefined
      ? null
      : Number(data.cost);
  return {
    assetId: data.assetId,
    problem: String(data.problem || '').trim(),
    type: data.type || 'corretiva',
    status: data.status || 'aberta',
    openingDate: data.openingDate || '',
    completionDate: data.completionDate || '',
    cost: Number.isFinite(cost) && cost >= 0 ? cost : null,
    responsible: String(data.responsible || '').trim(),
    serviceDescription: String(data.serviceDescription || '').trim(),
  };
}

export async function createMaintenance(data, asset) {
  const payload = {
    ...buildMaintenancePayload(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = doc(collection(db, COL));
  const batch = writeBatch(db);
  batch.set(ref, payload);

  // Coloca o patrimônio automaticamente "em manutenção" se a ordem estiver ativa
  if (
    asset &&
    asset.status !== 'baixado' &&
    ACTIVE_MAINTENANCE.includes(payload.status) &&
    asset.status !== 'manutencao'
  ) {
    batch.update(doc(db, 'assets', asset.id), {
      status: 'manutencao',
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();

  await logAudit({
    action: 'CREATE',
    entity: 'maintenance',
    entityId: ref.id,
    description: `Manutenção aberta para "${asset?.name || data.assetId}" (${payload.type}).`,
  });

  return { id: ref.id, ...payload };
}

export async function updateMaintenance(id, data, asset, restoreAssetStatus = null) {
  const payload = {
    ...buildMaintenancePayload(data),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.update(doc(db, COL, id), payload);

  if (asset && asset.status !== 'baixado') {
    if (ACTIVE_MAINTENANCE.includes(payload.status) && asset.status !== 'manutencao') {
      batch.update(doc(db, 'assets', asset.id), {
        status: 'manutencao',
        updatedAt: serverTimestamp(),
      });
    } else if (
      !ACTIVE_MAINTENANCE.includes(payload.status) &&
      restoreAssetStatus &&
      asset.status === 'manutencao'
    ) {
      batch.update(doc(db, 'assets', asset.id), {
        status: restoreAssetStatus,
        updatedAt: serverTimestamp(),
      });
    }
  }

  await batch.commit();

  await logAudit({
    action: 'UPDATE',
    entity: 'maintenance',
    entityId: id,
    description: `Manutenção de "${asset?.name || data.assetId}" atualizada para "${payload.status}".`,
  });
}

export async function deleteMaintenance(id) {
  await deleteDoc(doc(db, COL, id));
  await logAudit({
    action: 'DELETE',
    entity: 'maintenance',
    entityId: id,
    description: `Registro de manutenção ${id} excluído.`,
  });
}
