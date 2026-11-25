import {
  collection,
  doc,
  type Firestore,
  type CollectionReference,
  type DocumentReference,
} from 'firebase/firestore';
import { db } from '@/config/firebase';

export const PERTEMUAN8_ROOT_COLLECTION = 'pertemuan8Data';
export const PERTEMUAN8_APP_DOC = 'app';

// Backward-compatible constants for shared helpers
export const SPRINT2_ROOT_COLLECTION = PERTEMUAN8_ROOT_COLLECTION;
export const SPRINT2_APP_DOC = PERTEMUAN8_APP_DOC;

export type P8SubCollection =
  | 'users'
  | 'classes'
  | 'enrollments'
  | 'sessions'
  | 'attendance'
  | 'leaveRequests';

export type Sprint2SubCollection = P8SubCollection;

/**
 * Returns a typed CollectionReference pointing to:
 * /pertemuan8Data/app/{subCollection}
 */
export function getP8Collection(
  subCollection: P8SubCollection,
  database: Firestore = db
): CollectionReference {
  return collection(database, PERTEMUAN8_ROOT_COLLECTION, PERTEMUAN8_APP_DOC, subCollection);
}

/**
 * Returns a typed DocumentReference pointing to:
 * /pertemuan8Data/app/{subCollection}/{docId}
 */
export function getP8Doc(
  subCollection: P8SubCollection,
  docId: string,
  database: Firestore = db
): DocumentReference {
  return doc(database, PERTEMUAN8_ROOT_COLLECTION, PERTEMUAN8_APP_DOC, subCollection, docId);
}

export const getSprint2Collection = getP8Collection;
export const getSprint2Doc = getP8Doc;
