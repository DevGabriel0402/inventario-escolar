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

const COL = 'categories';

export async function listCategories() {
  const q = query(collection(db, COL), orderBy('name', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createCategory({ name, description = '', active = true }) {
  const payload = {
    name: name.trim(),
    description: description.trim(),
    active: Boolean(active),
    createdAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, COL), payload);
  await logAudit({
    action: 'CREATE',
    entity: 'categories',
    entityId: ref.id,
    description: `Categoria "${payload.name}" criada.`,
  });
  return { id: ref.id, ...payload };
}

export async function updateCategory(id, { name, description = '', active = true }) {
  const payload = {
    name: name.trim(),
    description: description.trim(),
    active: Boolean(active),
    updatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, COL, id), payload);
  await logAudit({
    action: 'UPDATE',
    entity: 'categories',
    entityId: id,
    description: `Categoria "${payload.name}" atualizada.`,
  });
  return { id, ...payload };
}

export async function deleteCategory(id, name = '') {
  // Regra de negócio: não excluir categoria vinculada a patrimônios ativos (ou existentes)
  const linked = await getDocs(
    query(collection(db, 'assets'), where('categoryId', '==', id), limit(1))
  );
  if (!linked.empty) {
    throw new Error(
      'Não é possível excluir esta categoria porque existem patrimônios vinculados a ela.'
    );
  }
  await deleteDoc(doc(db, COL, id));
  await logAudit({
    action: 'DELETE',
    entity: 'categories',
    entityId: id,
    description: `Categoria "${name || id}" excluída.`,
  });
}
