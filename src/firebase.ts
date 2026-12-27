import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyAV313YTLRflur-oTSj3cg4LXo9qcExidY",
  authDomain: "zoodi-collection.firebaseapp.com",
  projectId: "zoodi-collection",
  storageBucket: "zoodi-collection.firebasestorage.app",
  messagingSenderId: "237944885380",
  appId: "1:237944885380:web:6d689646fc5a3e375972d1",
  measurementId: "G-ZZ2PQWF2HR",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
