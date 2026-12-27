import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import type { SavedAddress } from "../types";

function getLocalKey(uid: string | null): string {
  return `zoodi_addresses_${uid || "guest"}`;
}

function readLocalAddresses(uid: string | null): SavedAddress[] {
  try {
    const raw = localStorage.getItem(getLocalKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAddress[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAddresses(uid: string | null, addresses: SavedAddress[]): void {
  try {
    localStorage.setItem(getLocalKey(uid), JSON.stringify(addresses));
  } catch {
    // Ignore storage quota errors
  }
}

function ensureSingleDefault(addresses: SavedAddress[], preferredDefaultId?: string): SavedAddress[] {
  if (addresses.length === 0) return [];
  const defaultId =
    preferredDefaultId && addresses.some((a) => a.id === preferredDefaultId)
      ? preferredDefaultId
      : addresses.find((a) => a.isDefault)?.id ?? addresses[0].id;
  return addresses.map((addr) => ({
    ...addr,
    isDefault: addr.id === defaultId,
  }));
}

function sortAddresses(addresses: SavedAddress[]): SavedAddress[] {
  return [...addresses].sort((a, b) => {
    if (Boolean(a.isDefault) !== Boolean(b.isDefault)) {
      return a.isDefault ? -1 : 1;
    }
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });
}

export async function loadSavedAddresses(uid: string | null): Promise<SavedAddress[]> {
  const localList = readLocalAddresses(uid);
  if (!uid) {
    return sortAddresses(ensureSingleDefault(localList));
  }

  try {
    const colRef = collection(db, "users", uid, "addresses");
    const snap = await getDocs(colRef);
    const remote: SavedAddress[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<SavedAddress>;
      remote.push({
        id: docSnap.id,
        fullName: String(data.fullName ?? ""),
        mobile: String(data.mobile ?? ""),
        pinCode: String(data.pinCode ?? ""),
        houseBuilding: String(data.houseBuilding ?? ""),
        streetArea: String(data.streetArea ?? ""),
        cityDistrict: String(data.cityDistrict ?? ""),
        state: String(data.state ?? "Kerala"),
        landmark: data.landmark ? String(data.landmark) : "",
        alternatePhone: data.alternatePhone ? String(data.alternatePhone) : "",
        addressType:
          data.addressType === "Work" || data.addressType === "Other"
            ? data.addressType
            : "Home",
        deliveryNote: data.deliveryNote ? String(data.deliveryNote) : "",
        isDefault: Boolean(data.isDefault),
        updatedAt: data.updatedAt ? String(data.updatedAt) : "",
      });
    });

    if (remote.length > 0) {
      const normalized = sortAddresses(ensureSingleDefault(remote));
      writeLocalAddresses(uid, normalized);
      return normalized;
    }
    return sortAddresses(ensureSingleDefault(localList));
  } catch {
    // Graceful fallback if Firestore rules deny access or database is offline
    return sortAddresses(ensureSingleDefault(localList));
  }
}

export async function upsertSavedAddress(
  uid: string | null,
  currentList: SavedAddress[],
  address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
): Promise<SavedAddress[]> {
  const id = address.id || `addr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const nextRecord: SavedAddress = {
    ...address,
    id,
    updatedAt: now,
    isDefault: address.isDefault ?? currentList.length === 0,
  };

  const merged = currentList.some((a) => a.id === id)
    ? currentList.map((a) => (a.id === id ? nextRecord : a))
    : [nextRecord, ...currentList];

  const normalized = sortAddresses(
    ensureSingleDefault(merged, nextRecord.isDefault ? id : undefined)
  );
  writeLocalAddresses(uid, normalized);

  if (uid) {
    try {
      await Promise.all(
        normalized.map((item) =>
          setDoc(doc(db, "users", uid, "addresses", item.id), item, {
            merge: true,
          })
        )
      );
    } catch {
      // Kept safely in localStorage fallback
    }
  }

  return normalized;
}

export async function removeSavedAddress(
  uid: string | null,
  currentList: SavedAddress[],
  addressId: string
): Promise<SavedAddress[]> {
  const remaining = currentList.filter((a) => a.id !== addressId);
  const normalized = sortAddresses(ensureSingleDefault(remaining));
  writeLocalAddresses(uid, normalized);

  if (uid) {
    try {
      await deleteDoc(doc(db, "users", uid, "addresses", addressId));
      if (normalized.length > 0) {
        const defaultAddr = normalized.find((a) => a.isDefault);
        if (defaultAddr) {
          await setDoc(
            doc(db, "users", uid, "addresses", defaultAddr.id),
            { isDefault: true },
            { merge: true }
          );
        }
      }
    } catch {
      // Fallback already persisted locally
    }
  }

  return normalized;
}

export async function setDefaultSavedAddress(
  uid: string | null,
  currentList: SavedAddress[],
  addressId: string
): Promise<SavedAddress[]> {
  const normalized = sortAddresses(ensureSingleDefault(currentList, addressId));
  writeLocalAddresses(uid, normalized);

  if (uid) {
    try {
      await Promise.all(
        normalized.map((item) =>
          setDoc(
            doc(db, "users", uid, "addresses", item.id),
            { isDefault: item.id === addressId },
            { merge: true }
          )
        )
      );
    } catch {
      // Fallback already persisted locally
    }
  }

  return normalized;
}
