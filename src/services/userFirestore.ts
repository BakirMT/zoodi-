import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase";
import type {
  CartItem,
  CouponCode,
  EventOffer,
  FirestoreUserProfile,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  SavedAddress,
} from "../types";
import {
  fromFirestoreAddressDoc,
  normalizeFirestoreCoupon,
  normalizeFirestoreOrder,
  sanitizeCouponDocId,
  sortOrdersByCreatedAtDesc,
  toFirestoreAddressPayload,
  toFirestoreCartDoc,
  toFirestoreUserProfilePayload,
  toFirestoreWishlistDoc,
  type FirestoreOrderCreatePayload,
} from "../utils/firestoreSyncUtils";

function handleError(
  err: unknown,
  operation: string,
  path: string,
  onError?: (error: Error) => void
): void {
  const error = err instanceof Error ? err : new Error(String(err));
  if (onError) {
    onError(error);
    return;
  }
  const code = (err as { code?: string } | null)?.code;
  if (code === "permission-denied" || code === "not-found") {
    // Gracefully suppress expected auth-transition or legacy-order noise
    return;
  }
  console.warn(`[Firestore:${operation}] ${path}:`, error.message);
}

/* -------------------------------------------------------------------------- */
/*  User Profile: users/{uid}                                                 */
/* -------------------------------------------------------------------------- */

export function subscribeUserProfile(
  uid: string,
  onData: (profile: FirestoreUserProfile | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const ref = doc(db, "users", uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onData(
        toFirestoreUserProfilePayload({
          displayName: String(data.displayName ?? ""),
          email: String(data.email ?? ""),
          phone: String(data.phone ?? ""),
          alternatePhone: String(data.alternatePhone ?? ""),
          photoURL: String(data.photoURL ?? ""),
        })
      );
    },
    (err) => handleError(err, "listen", `users/${uid}`, onError)
  );
}

export async function upsertUserProfile(
  uid: string,
  profile: Partial<FirestoreUserProfile>
): Promise<void> {
  const ref = doc(db, "users", uid);
  // Explicitly whitelist fields — never write or trust `isAdmin` in Firestore
  const safePayload = toFirestoreUserProfilePayload(profile);
  await setDoc(
    ref,
    {
      ...safePayload,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/* -------------------------------------------------------------------------- */
/*  Addresses: users/{uid}/addresses/{addressId}                              */
/* -------------------------------------------------------------------------- */

function sortAddresses(addresses: SavedAddress[]): SavedAddress[] {
  return [...addresses].sort((a, b) => {
    if (Boolean(a.isDefault) !== Boolean(b.isDefault)) {
      return a.isDefault ? -1 : 1;
    }
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });
}

export function subscribeUserAddresses(
  uid: string,
  onData: (addresses: SavedAddress[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, "users", uid, "addresses");
  return onSnapshot(
    colRef,
    (snap) => {
      const list: SavedAddress[] = [];
      snap.forEach((docSnap) => {
        list.push(
          fromFirestoreAddressDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          )
        );
      });
      onData(sortAddresses(list));
    },
    (err) => handleError(err, "listen", `users/${uid}/addresses`, onError)
  );
}

export async function syncUserAddressesBatch(
  uid: string,
  addresses: SavedAddress[]
): Promise<void> {
  const batch = writeBatch(db);
  for (const addr of addresses) {
    const ref = doc(db, "users", uid, "addresses", addr.id);
    batch.set(
      ref,
      {
        ...toFirestoreAddressPayload(addr),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();
}

export async function deleteUserAddressBatch(
  uid: string,
  addressId: string,
  nextDefaultId?: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, "users", uid, "addresses", addressId));
  if (nextDefaultId) {
    batch.set(
      doc(db, "users", uid, "addresses", nextDefaultId),
      { isDefault: true, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  await batch.commit();
}

/* -------------------------------------------------------------------------- */
/*  Cart: users/{uid}/cart/{itemKey}                                          */
/* -------------------------------------------------------------------------- */

export function subscribeUserCartDocs(
  uid: string,
  onData: (rawItems: Array<{ id: string; data: Record<string, unknown> }>) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, "users", uid, "cart");
  return onSnapshot(
    colRef,
    (snap) => {
      const items: Array<{ id: string; data: Record<string, unknown> }> = [];
      snap.forEach((docSnap) => {
        items.push({
          id: docSnap.id,
          data: docSnap.data() as Record<string, unknown>,
        });
      });
      onData(items);
    },
    (err) => handleError(err, "listen", `users/${uid}/cart`, onError)
  );
}

export async function upsertUserCartItem(
  uid: string,
  itemKey: string,
  item: CartItem,
  events: EventOffer[] = []
): Promise<void> {
  const ref = doc(db, "users", uid, "cart", itemKey);
  const payload = toFirestoreCartDoc(item, events);
  await setDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUserCartItem(
  uid: string,
  itemKey: string
): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "cart", itemKey));
}

export async function clearUserCartBatch(uid: string): Promise<void> {
  const colRef = collection(db, "users", uid, "cart");
  const snap = await getDocs(colRef);
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.forEach((docSnap) => {
    batch.delete(docSnap.ref);
  });
  await batch.commit();
}

/* -------------------------------------------------------------------------- */
/*  Wishlist: users/{uid}/wishlist/{productId}                                */
/* -------------------------------------------------------------------------- */

export function subscribeUserWishlistIds(
  uid: string,
  onData: (productIds: string[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, "users", uid, "wishlist");
  return onSnapshot(
    colRef,
    (snap) => {
      const ids: string[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const pid = String(data.productId ?? docSnap.id).trim();
        if (pid) ids.push(pid);
      });
      onData(ids);
    },
    (err) => handleError(err, "listen", `users/${uid}/wishlist`, onError)
  );
}

export async function addUserWishlistItem(
  uid: string,
  product: Product,
  events: EventOffer[] = []
): Promise<void> {
  const ref = doc(db, "users", uid, "wishlist", product.id);
  const payload = toFirestoreWishlistDoc(product, events);
  await setDoc(ref, {
    ...payload,
    addedAt: serverTimestamp(),
  });
}

export async function removeUserWishlistItem(
  uid: string,
  productId: string
): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "wishlist", productId));
}

/* -------------------------------------------------------------------------- */
/*  Used Coupons: users/{uid}/usedCoupons/{couponCode}                        */
/* -------------------------------------------------------------------------- */

export function subscribeUserUsedCoupons(
  uid: string,
  onData: (codes: string[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, "users", uid, "usedCoupons");
  return onSnapshot(
    colRef,
    (snap) => {
      const codes: string[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const code = sanitizeCouponDocId(String(data.code ?? docSnap.id));
        if (code) codes.push(code);
      });
      onData(codes);
    },
    (err) => handleError(err, "listen", `users/${uid}/usedCoupons`, onError)
  );
}

export async function recordUsedCoupon(
  uid: string,
  couponCode: string,
  orderId: string
): Promise<void> {
  const code = sanitizeCouponDocId(couponCode);
  if (!code) return;
  const ref = doc(db, "users", uid, "usedCoupons", code);
  await setDoc(ref, {
    code,
    orderId: orderId.trim(),
    usedAt: serverTimestamp(),
  });
}

/* -------------------------------------------------------------------------- */
/*  Store-Wide Coupons: coupons/{CODE}                                        */
/* -------------------------------------------------------------------------- */

export function subscribeCoupons(
  onData: (coupons: CouponCode[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const colRef = collection(db, "coupons");
  return onSnapshot(
    colRef,
    (snap) => {
      const list: CouponCode[] = [];
      snap.forEach((docSnap) => {
        const parsed = normalizeFirestoreCoupon(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) list.push(parsed);
      });
      onData(list);
    },
    (err) => handleError(err, "listen", "coupons", onError)
  );
}

export async function saveCouponToFirestore(coupon: CouponCode): Promise<void> {
  const code = sanitizeCouponDocId(coupon.code);
  if (!code) throw new Error("Coupon code is required.");
  const ref = doc(db, "coupons", code);
  await setDoc(ref, {
    code,
    discountType: coupon.discountType === "percent" ? "percent" : "flat",
    value: Number(coupon.value),
    minOrder: Math.max(0, Number(coupon.minOrder) || 0),
    ...(coupon.maxUsesPerUser !== undefined
      ? { maxUsesPerUser: Math.max(0, Math.floor(coupon.maxUsesPerUser)) }
      : { maxUsesPerUser: 1 }),
    active: Boolean(coupon.active),
    updatedAt: serverTimestamp(),
  });
}

export async function toggleCouponActiveInFirestore(
  code: string,
  active: boolean
): Promise<void> {
  const cleanCode = sanitizeCouponDocId(code);
  if (!cleanCode) return;
  const ref = doc(db, "coupons", cleanCode);
  await setDoc(
    ref,
    { code: cleanCode, active: Boolean(active), updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function deleteCouponFromFirestore(code: string): Promise<void> {
  const cleanCode = sanitizeCouponDocId(code);
  if (!cleanCode) return;
  await deleteDoc(doc(db, "coupons", cleanCode));
}

/* -------------------------------------------------------------------------- */
/*  Orders: orders/{orderId} (Hybrid with Code.gs + OneSignal)                */
/* -------------------------------------------------------------------------- */

/**
 * Subscribes strictly to the signed-in user's orders using `where("userId", "==", uid)`
 * and sorts by `createdAt` descending on the client side (no composite index needed).
 */
export function subscribeUserOrders(
  uid: string,
  onData: (orders: OrderRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "orders"), where("userId", "==", uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: OrderRecord[] = [];
      snap.forEach((docSnap) => {
        list.push(
          normalizeFirestoreOrder(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          )
        );
      });
      onData(sortOrdersByCreatedAtDesc(list));
    },
    (err) => handleError(err, "listen", "orders", onError)
  );
}

export async function saveOrderToFirestore(
  payload: FirestoreOrderCreatePayload
): Promise<void> {
  const orderId = payload.orderId.trim();
  if (!orderId) return;
  const ref = doc(db, "orders", orderId);
  await setDoc(ref, {
    ...payload,
    orderId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateOrderInFirestore(
  orderId: string,
  updates: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    trackingId?: string;
  }
): Promise<void> {
  const cleanId = orderId.trim();
  if (!cleanId) return;
  const ref = doc(db, "orders", cleanId);
  try {
    await updateDoc(ref, {
      ...(updates.status !== undefined ? { status: updates.status } : {}),
      ...(updates.paymentStatus !== undefined
        ? { paymentStatus: updates.paymentStatus }
        : {}),
      ...(updates.trackingId !== undefined
        ? { trackingId: updates.trackingId.trim() }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    // Ignore missing docs for older Sheet-only orders created before Firestore sync
    if (code === "not-found") return;
    handleError(err, "update", `orders/${cleanId}`);
  }
}
