import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { logAudit } from './auditService.js';

const SECTORS = 'sectors';
const LOCATIONS = 'locations';

// ---------- Setores ----------
export async function listSectors() {
  const q = query(collection(db, SECTORS), orderBy('name', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createSector({ name, description = '', responsible = '' }) {
  const payload = {
    name: name.trim(),
    description: description.trim(),
    responsible: responsible.trim(),
    createdAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, SECTORS), payload);
  await logAudit({
    action: 'CREATE',
    entity: 'sectors',
    entityId: ref.id,
    description: `Setor "${payload.name}" criado.`,
  });
  return { id: ref.id, ...payload };
}

export async function updateSector(id, { name, description = '', responsible = '' }) {
  const payload = {
    name: name.trim(),
    description: description.trim(),
    responsible: responsible.trim(),
    updatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, SECTORS, id), payload);
  await logAudit({
    action: 'UPDATE',
    entity: 'sectors',
    entityId: id,
    description: `Setor "${payload.name}" atualizado.`,
  });
  return { id, ...payload };
}

export async function deleteSector(id, name = '') {
  const linked = await getDocs(
    query(collection(db, LOCATIONS), where('sectorId', '==', id), limit(1))
  );
  if (!linked.empty) {
    throw new Error(
      'Não é possível excluir este setor porque existem salas vinculadas a ele.'
    );
  }
  await deleteDoc(doc(db, SECTORS, id));
  await logAudit({
    action: 'DELETE',
    entity: 'sectors',
    entityId: id,
    description: `Setor "${name || id}" excluído.`,
  });
}

// ---------- Salas / Localizações ----------
export async function listLocations() {
  const q = query(collection(db, LOCATIONS), orderBy('name', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createLocation({
  name,
  code = '',
  sectorId,
  sector = '',
  responsible = '',
  observations = '',
  active = true,
}) {
  const payload = {
    name: name.trim(),
    code: code.trim(),
    sectorId,
    sector: sector.trim(),
    responsible: responsible.trim(),
    observations: observations.trim(),
    active: Boolean(active),
    createdAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, LOCATIONS), payload);
  await logAudit({
    action: 'CREATE',
    entity: 'locations',
    entityId: ref.id,
    description: `Sala "${payload.name}" criada no setor "${payload.sector || sectorId}".`,
  });
  return { id: ref.id, ...payload };
}

export async function updateLocation(
  id,
  { name, code = '', sectorId, sector = '', responsible = '', observations = '', active = true }
) {
  const payload = {
    name: name.trim(),
    code: code.trim(),
    sectorId,
    sector: sector.trim(),
    responsible: responsible.trim(),
    observations: observations.trim(),
    active: Boolean(active),
    updatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, LOCATIONS, id), payload);
  await logAudit({
    action: 'UPDATE',
    entity: 'locations',
    entityId: id,
    description: `Sala "${payload.name}" atualizada.`,
  });
  return { id, ...payload };
}

export async function deleteLocation(id, name = '') {
  // Regra de negócio: não permitir excluir salas com patrimônios vinculados
  const linked = await getDocs(
    query(collection(db, 'assets'), where('locationId', '==', id), limit(1))
  );
  if (!linked.empty) {
    throw new Error(
      'Não é possível excluir esta sala porque existem patrimônios vinculados a ela. Transfira os bens primeiro.'
    );
  }
  await deleteDoc(doc(db, LOCATIONS, id));
  await logAudit({
    action: 'DELETE',
    entity: 'locations',
    entityId: id,
    description: `Sala "${name || id}" excluída.`,
  });
}
