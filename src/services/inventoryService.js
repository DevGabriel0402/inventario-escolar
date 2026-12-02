import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { logAudit } from './auditService.js';

const INVENTORIES = 'physicalInventories';
const ITEMS = 'inventoryItems';

export async function listInventories() {
  const q = query(collection(db, INVENTORIES), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getInventory(id) {
  const snap = await getDoc(doc(db, INVENTORIES, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listInventoryItems(inventoryId) {
  const q = query(collection(db, ITEMS), where('inventoryId', '==', inventoryId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Inicia um inventário físico e gera automaticamente os itens esperados
 * (excluindo bens já baixados) em lotes seguros de até 400 escritas.
 */
export async function createInventory({
  name,
  type,
  sectorId = null,
  locationId = null,
  categoryId = null,
  expectedAssets = [],
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuário não autenticado.');
  if (!expectedAssets.length) {
    throw new Error('Nenhum patrimônio ativo encontrado para o escopo selecionado.');
  }

  const invRef = doc(collection(db, INVENTORIES));
  const invPayload = {
    name: name.trim(),
    type,
    sectorId: type === 'setor' ? sectorId : null,
    locationId: type === 'sala' ? locationId : null,
    categoryId: type === 'categoria' ? categoryId : null,
    responsibleUserId: uid,
    startDate: serverTimestamp(),
    endDate: null,
    status: 'em_andamento',
    totalExpected: expectedAssets.length,
    createdAt: serverTimestamp(),
  };

  // Grava o cabeçalho + primeiro lote de itens (limite do Firestore: 500 ops por batch)
  const CHUNK = 400;
  for (let i = 0; i < expectedAssets.length; i += CHUNK) {
    const batch = writeBatch(db);
    if (i === 0) batch.set(invRef, invPayload);
    const slice = expectedAssets.slice(i, i + CHUNK);
    slice.forEach((asset) => {
      const itemRef = doc(collection(db, ITEMS));
      batch.set(itemRef, {
        inventoryId: invRef.id,
        assetId: asset.id,
        checkingStatus: 'pendente',
        observations: '',
        checkedAt: null,
        checkedBy: null,
      });
    });
    await batch.commit();
  }

  await logAudit({
    action: 'CREATE',
    entity: 'physicalInventories',
    entityId: invRef.id,
    description: `Inventário físico "${invPayload.name}" iniciado (${expectedAssets.length} bens esperados).`,
  });

  return { id: invRef.id, ...invPayload };
}

export async function checkInventoryItem(itemId, { checkingStatus, observations = '' }) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuário não autenticado.');

  await updateDoc(doc(db, ITEMS, itemId), {
    checkingStatus,
    observations: String(observations || '').trim(),
    checkedAt: serverTimestamp(),
    checkedBy: uid,
  });
}

export async function finalizeInventory(inventoryId, summary = {}) {
  await updateDoc(doc(db, INVENTORIES, inventoryId), {
    status: 'finalizado',
    endDate: serverTimestamp(),
    summary,
  });

  await logAudit({
    action: 'FINALIZE',
    entity: 'physicalInventories',
    entityId: inventoryId,
    description: `Inventário físico finalizado (${summary.encontrado ?? 0} encontrados de ${summary.total ?? 0}).`,
  });
}

export async function deleteInventory(inventoryId, name = '') {
  const items = await listInventoryItems(inventoryId);
  const CHUNK = 400;
  for (let i = 0; i < items.length; i += CHUNK) {
    const batch = writeBatch(db);
    items.slice(i, i + CHUNK).forEach((item) => {
      batch.delete(doc(db, ITEMS, item.id));
    });
    if (i + CHUNK >= items.length) {
      batch.delete(doc(db, INVENTORIES, inventoryId));
    }
    await batch.commit();
  }
  if (items.length === 0) {
    const batch = writeBatch(db);
    batch.delete(doc(db, INVENTORIES, inventoryId));
    await batch.commit();
  }

  await logAudit({
    action: 'DELETE',
    entity: 'physicalInventories',
    entityId: inventoryId,
    description: `Inventário em andamento "${name || inventoryId}" removido.`,
  });
}
