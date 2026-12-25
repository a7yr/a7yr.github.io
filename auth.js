import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, set, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyD6cTexajg5qthbeK3Z4lBwR-eIgojtI78",
  authDomain: "a7yrshitvc.firebaseapp.com",
  databaseURL: "https://a7yrshitvc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "a7yrshitvc"
};

const ADMIN_UID = "J0YcSstSOONJuIeYFR9fEtEuOjq2";
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export { ref, set, update };

export let isAdmin = false;

onAuthStateChanged(auth, (user) => {
  isAdmin = !!(user && user.uid === ADMIN_UID);
  document.body.classList.toggle("admin-mode", isAdmin);
  window.dispatchEvent(new CustomEvent("admin-auth-change", { detail: { isAdmin, user } }));
});
