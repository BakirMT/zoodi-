import type { SavedAddress } from "../types";
import { GUEST_STORAGE_KEYS } from "../utils/firestoreSyncUtils";

function readGuestAddresses(): SavedAddress[] {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEYS.addresses);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAddress[]) : [];
  } catch {
    return [];
  }
}

function writeGuestAddresses(addresses: SavedAddress[]): void {
  try {
    localStorage.setItem(
      GUEST_STORAGE_KEYS.addresses,
      JSON.stringify(addresses)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function ensureSingleDefaultAddress(
  addresses: SavedAddress[],
  preferredDefaultId?: string
): SavedAddress[] {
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

export function sortSavedAddresses(addresses: SavedAddress[]): SavedAddress[] {
  return [...addresses].sort((a, b) => {
    if (Boolean(a.isDefault) !== Boolean(b.isDefault)) {
      return a.isDefault ? -1 : 1;
    }
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });
}

export function loadGuestAddresses(): SavedAddress[] {
  return sortSavedAddresses(ensureSingleDefaultAddress(readGuestAddresses()));
}

export function buildNormalizedUpsertAddresses(
  currentList: SavedAddress[],
  address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
): SavedAddress[] {
  const id =
    address.id ||
    `addr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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

  return sortSavedAddresses(
    ensureSingleDefaultAddress(merged, nextRecord.isDefault ? id : undefined)
  );
}

export function upsertGuestAddress(
  currentList: SavedAddress[],
  address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
): SavedAddress[] {
  const normalized = buildNormalizedUpsertAddresses(currentList, address);
  writeGuestAddresses(normalized);
  return normalized;
}

export function removeGuestAddress(
  currentList: SavedAddress[],
  addressId: string
): SavedAddress[] {
  const remaining = currentList.filter((a) => a.id !== addressId);
  const normalized = sortSavedAddresses(ensureSingleDefaultAddress(remaining));
  writeGuestAddresses(normalized);
  return normalized;
}

export function setDefaultGuestAddress(
  currentList: SavedAddress[],
  addressId: string
): SavedAddress[] {
  const normalized = sortSavedAddresses(
    ensureSingleDefaultAddress(currentList, addressId)
  );
  writeGuestAddresses(normalized);
  return normalized;
}
