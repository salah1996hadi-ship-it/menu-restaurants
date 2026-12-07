import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, query, where, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// إعدادات مشروع Firebase: menu-restaurants-16b09
const firebaseConfig = {
  apiKey: "AIzaSyAD1Y1I9p_uewVxkmvTMsvIpha-Ahh6e2_w",
  authDomain: "menu-restaurants-16b09.firebaseapp.com",
  projectId: "menu-restaurants-16b09",
  storageBucket: "menu-restaurants-16b09.firebasestorage.app",
  messagingSenderId: "626209264867",
  appId: "1:626209264867:web:6c7f092829c16d4fd2a1d6"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modalRoot");
let currentUser = null;
let userProfile = null;
let restaurant = null;
let categories = [];
let menuItems = [];
let cart = [];
let activeCategory = "الكل";

const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();
const money = n => new Intl.NumberFormat("ar-IQ").format(Number(n || 0)) + " د.ع";
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => el.classList.add("hidden"), 3500);
}
function go(path) { location.hash = path; }
function routeParts() { return location.hash.replace(/^#\/?/, "").split("/").filter(Boolean); }
function shell(html) { appEl.innerHTML = html; }
function hero(title, desc, actions = "") {
  return `<section class="hero"><div class="wrap"><h1>${title}</h1><p>${desc}</p>${actions ? `<div class="hero-actions">${actions}</div>` : ""}</div></section>`;
}
function modal(html) {
  modalRoot.innerHTML = `<div class="modalback" id="modalBack"><div class="modal">${html}</div></div>`;
  document.getElementById("modalBack").addEventListener("click", event => {
    if (event.target.id === "modalBack") closeModal();
  });
}
function closeModal() { modalRoot.innerHTML = ""; }
window.closeModal = closeModal;
function errorText(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": "هذا البريد مسجل مسبقاً. جرّب تسجيل الدخول.",
    "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/weak-password": "كلمة المرور ضعيفة؛ استخدم 6 أحرف أو أكثر.",
    "auth/invalid-email": "صيغة البريد الإلكتروني غير صحيحة.",
    "auth/network-request-failed": "تعذر الاتصال. تحقق من الإنترنت وحاول مجدداً.",
    "permission-denied": "قواعد Firestore لا تسمح بهذه العملية حالياً. نحتاج ضبط القواعد أولاً.",
    "failed-precondition": "توجد إعدادات ناقصة في قاعدة البيانات. أرسل رسالة الخطأ للإدارة."
  };
  return messages[code] || `حدث خطأ: ${error?.message || "حاول مرة أخرى"}`;
}

function publicHome() {
  shell(`${hero("كل مطعم… منيوه وطلباته بمكان واحد", "منصة عربية تساعد المطاعم على عرض وجباتها واستقبال الطلبات إلكترونياً.", '<button class="btn gold" id="heroRegister">سجّل مطعمك</button><button class="btn light" id="heroLogin">دخول المطاعم</button>')}
    <section class="section"><div class="wrap"><div class="section-head"><h2>كيف تعمل المنصة؟</h2><span class="pill">سهلة وسريعة</span></div>
      <div class="three"><div class="panel"><h3>١. أنشئ مطعمك</h3><p class="muted">سجّل بيانات مطعمك وأضف معلومات التواصل.</p></div><div class="panel"><h3>٢. جهّز المنيو</h3><p class="muted">أضف الأقسام والوجبات والأسعار والصور.</p></div><div class="panel"><h3>٣. استقبل الطلبات</h3><p class="muted">شارك رابطك واستقبل الطلبات في لوحة التحكم.</p></div></div>
    </div></section>
    <section class="section"><div class="wrap"><div class="panel row"><div><h2>جاهز تطوّر شغل مطعمك؟</h2><p class="muted">أنشئ حسابك، وسيظهر مطعمك بعد موافقة الإدارة وتفعيل الاشتراك.</p></div><button class="btn" id="bottomRegister">إنشاء حساب مطعم</button></div></div></section>`);
  document.getElementById("heroRegister").onclick = () => go("/register");
  document.getElementById("heroLogin").onclick = () => go("/login");
  document.getElementById("bottomRegister").onclick = () => go("/register");
}

function registerPage() {
  shell(`${hero("سجّل مطعمك", "أنشئ حساباً خاصاً بمطعمك وابدأ تجهيز المنيو.")}
    <section class="section"><div class="wrap"><form class="panel" id="registerForm">
      <div class="two">
        <div class="field"><label>اسم المطعم</label><input name="name" required maxlength="70" placeholder="مثلاً: مطعم الذوق"></div>
        <div class="field"><label>اسم صاحب المطعم</label><input name="owner" required maxlength="70"></div>
        <div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label>رقم الهاتف</label><input name="phone" required inputmode="tel" placeholder="07xxxxxxxxx"></div>
        <div class="field"><label>كلمة المرور</label><input name="password" type="password" minlength="6" required autocomplete="new-password"></div>
        <div class="field"><label>المدينة / المنطقة</label><input name="area" required placeholder="النجف - ..."></div>
      </div>
      <div class="field"><label>وصف مختصر للمطعم</label><textarea name="description" rows="3"></textarea></div>
      <div class="notice">بعد التسجيل يبقى حساب المطعم بانتظار موافقة مدير المنصة. لا تشارك كلمة المرور مع أي شخص.</div>
      <button class="btn" id="registerSubmit" style="width:100%;margin-top:14px">إنشاء الحساب</button>
      <p class="muted" style="text-align:center">لديك حساب؟ <a href="#/login" style="color:var(--green);font-weight:700">دخول المطاعم</a></p>
    </form></div></section>`);
  document.getElementById("registerForm").addEventListener("submit", register);
}

async function register(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const data = Object.fromEntries(form.entries());
  const button = document.getElementById("registerSubmit");
  button.disabled = true;
  button.textContent = "جاري إنشاء الحساب…";
  try {
    const email = data.email.trim().toLowerCase();
    const credential = await createUserWithEmailAndPassword(auth, email, data.password);
    const uid = credential.user.uid;
    const restaurantRef = await addDoc(collection(db, "restaurants"), {
      ownerUid: uid,
      name: data.name.trim(),
      ownerName: data.owner.trim(),
      email,
      phone: data.phone.trim(),
      area: data.area.trim(),
      description: data.description.trim(),
      status: "pending",
      subscriptionStatus: "inactive",
      createdAt: serverTimestamp(),
      currency: "IQD",
      deliveryZones: [],
      deliveryFee: 0,
      minOrder: 0,
      theme: { primary: "#123b32", accent: "#c6a15b" }
    });
    await setDoc(doc(db, "users", uid), {
      uid, email, role: "restaurant", restaurantId: restaurantRef.id, createdAt: serverTimestamp()
    });
    toast("تم إنشاء الحساب بنجاح. حسابك بانتظار موافقة الإدارة.");
    go("/dashboard");
  } catch (error) {
    console.error(error);
    toast(errorText(error));
    button.disabled = false;
    button.textContent = "إنشاء الحساب";
  }
}

function loginPage() {
  shell(`${hero("دخول المطاعم", "سجّل الدخول لإدارة المنيو والطلبات.")}
    <section class="section"><div class="wrap"><form class="panel" id="loginForm" style="max-width:520px;margin:auto">
      <div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label>كلمة المرور</label><input name="password" type="password" required autocomplete="current-password"></div>
      <button class="btn" id="loginSubmit" style="width:100%">دخول</button>
      <p class="muted" style="text-align:center">ليس لديك حساب؟ <a href="#/register" style="color:var(--green);font-weight:700">سجّل مطعمك</a></p>
    </form></div></section>`);
  document.getElementById("loginForm").addEventListener("submit", login);
}
async function login(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const button = document.getElementById("loginSubmit");
  button.disabled = true;
  button.textContent = "جاري الدخول…";
  try {
    await signInWithEmailAndPassword(auth, form.get("email").trim().toLowerCase(), form.get("password"));
    go("/dashboard");
  } catch (error) {
    console.error(error);
    toast(errorText(error));
    button.disabled = false;
    button.textContent = "دخول";
  }
}

async function loadProfile() {
  if (!currentUser) return;
  const userSnap = await getDoc(doc(db, "users", currentUser.uid));
  userProfile = userSnap.exists() ? userSnap.data() : null;
  restaurant = null;
  if (userProfile?.restaurantId) {
    const restaurantSnap = await getDoc(doc(db, "restaurants", userProfile.restaurantId));
    if (restaurantSnap.exists()) restaurant = { id: restaurantSnap.id, ...restaurantSnap.data() };
  }
}
async function dashboard() {
  if (!currentUser) { go("/login"); return; }
  shell('<section class="section"><div class="wrap"><div class="panel">جاري تحميل لوحة التحكم…</div></div></section>');
  try {
    const token = await currentUser.getIdTokenResult(true);
    if (token.claims.admin === true) { await adminDashboard(); return; }
    await loadProfile();
    if (!userProfile) {
      shell('<section class="section"><div class="wrap"><div class="panel">لم يتم العثور على ملف الحساب. إذا كان التسجيل سابقاً ولم يكتمل، تواصل مع الإدارة.</div></div></section>');
      return;
    }
    if (!restaurant) {
      shell('<section class="section"><div class="wrap"><div class="panel">لا يوجد مطعم مرتبط بهذا الحساب. تواصل مع الإدارة.</div></div></section>');
      return;
    }
    const approved = restaurant.status === "active";
    const subActive = restaurant.subscriptionStatus === "active" && (!restaurant.subscriptionEnd || (restaurant.subscriptionEnd.toDate && restaurant.subscriptionEnd.toDate() > new Date()));
    shell(`${hero(`أهلاً ${esc(restaurant.name)}`, "لوحة إدارة مطعمك. من هنا تتحكم بالمنيو والطلبات.", `<button class="btn gold" id="viewStore">عرض المنيو</button><button class="btn light" id="logoutDash">تسجيل خروج</button>`)}
      <section class="section"><div class="wrap"><div class="panel">
        <div class="row"><div><h2>حالة المطعم</h2><p class="muted">${approved ? "المطعم مفعل" : "حسابك بانتظار موافقة الإدارة"}</p></div><span class="tagstatus ${approved ? "" : "pending"}">${approved ? "مفعل" : "قيد المراجعة"}</span></div>
        <div class="row"><div><b>الاشتراك</b><p class="muted">${subActive ? "اشتراك فعال" : "لا يوجد اشتراك فعال"}</p></div><button class="btn" id="subscriptionBtn">تفاصيل الاشتراك</button></div>
      </div><div class="tabs"><button class="tab active" data-tab="orders">الطلبات</button><button class="tab" data-tab="menu">إدارة المنيو</button><button class="tab" data-tab="settings">إعدادات المطعم</button></div><div id="dashContent"></div></div></section>`);
    document.getElementById("viewStore").onclick = () => go(`/store/${restaurant.id}`);
    document.getElementById("logoutDash").onclick = logout;
    document.getElementById("subscriptionBtn").onclick = subscriptionInfo;
    document.querySelectorAll("[data-tab]").forEach(button => button.onclick = () => {
      document.querySelectorAll("[data-tab]").forEach(item => item.classList.toggle("active", item === button));
      if (button.dataset.tab === "orders") ordersPanel();
      if (button.dataset.tab === "menu") menuAdminPanel();
      if (button.dataset.tab === "settings") settingsPanel();
    });
    await ordersPanel();
  } catch (error) { console.error(error); shell(`<section class="section"><div class="wrap"><div class="panel">تعذر تحميل لوحة التحكم: ${esc(errorText(error))}</div></div></section>`); }
}

function statusName(status) { return ({pending:"جديد",accepted:"مقبول",preparing:"قيد التحضير",ready:"جاهز",delivered:"تم التوصيل",cancelled:"ملغي"}[status] || status || "—"); }
function dateText(value) { try { return value?.toDate ? value.toDate().toLocaleString("ar-IQ") : "—"; } catch { return "—"; } }
async function ordersPanel() {
  const host = document.getElementById("dashContent");
  if (!host || !restaurant) return;
  host.innerHTML = '<div class="panel">جاري تحميل الطلبات…</div>';
  try {
    const result = await getDocs(query(collection(db, "orders"), where("restaurantId", "==", restaurant.id), orderBy("createdAt", "desc"), limit(100)));
    const rows = result.docs.map(item => ({ id: item.id, ...item.data() }));
    host.innerHTML = `<div class="section-head"><h2>آخر الطلبات (${rows.length})</h2><button class="btn light" id="refreshOrders">تحديث</button></div>${rows.length ? `<div class="panel tablewrap"><table><thead><tr><th>رقم</th><th>الزبون</th><th>المجموع</th><th>الحالة</th><th>التاريخ</th><th>تفاصيل</th></tr></thead><tbody>${rows.map(order => `<tr><td>${esc(order.orderNumber || order.id.slice(0, 6))}</td><td>${esc(order.customer?.name)}</td><td>${money(order.total)}</td><td><span class="tagstatus ${order.status === "pending" ? "pending" : order.status === "cancelled" ? "cancelled" : ""}">${statusName(order.status)}</span></td><td>${dateText(order.createdAt)}</td><td><button class="btn light" data-order="${order.id}">فتح</button></td></tr>`).join("")}</tbody></table></div>` : '<div class="panel empty">لا توجد طلبات حتى الآن.</div>'}`;
    document.getElementById("refreshOrders").onclick = ordersPanel;
    host.querySelectorAll("[data-order]").forEach(button => button.onclick = () => showOrder(button.dataset.order));
  } catch (error) { console.error(error); host.innerHTML = `<div class="panel">تعذر تحميل الطلبات: ${esc(errorText(error))}</div>`; }
}
async function showOrder(id) {
  try {
    const snap = await getDoc(doc(db, "orders", id));
    if (!snap.exists()) return;
    const order = snap.data();
    modal(`<div class="row"><h2>تفاصيل الطلب</h2><button class="btn light" id="closeOrder">إغلاق</button></div><p>الزبون: <b>${esc(order.customer?.name)}</b></p><p>الهاتف: ${esc(order.customer?.phone)}</p><p>العنوان: ${esc(order.customer?.address)}</p><p>ملاحظات: ${esc(order.customer?.notes || "—")}</p><hr>${(order.items || []).map(item => `<div class="row"><span>${esc(item.name)} × ${item.qty}</span><b>${money(item.price * item.qty)}</b></div>`).join("")}<hr><div class="row"><b>المجموع مع التوصيل</b><b>${money(order.total)}</b></div><div class="field"><label>تحديث حالة الطلب</label><select id="orderStatus">${["pending","accepted","preparing","ready","delivered","cancelled"].map(status => `<option value="${status}" ${order.status === status ? "selected" : ""}>${statusName(status)}</option>`).join("")}</select></div><button class="btn" id="saveOrderStatus" style="width:100%">حفظ الحالة</button>`);
    document.getElementById("closeOrder").onclick = closeModal;
    document.getElementById("saveOrderStatus").onclick = async () => {
      try { await updateDoc(doc(db, "orders", id), { status: document.getElementById("orderStatus").value, updatedAt: serverTimestamp() }); closeModal(); toast("تم تحديث حالة الطلب"); ordersPanel(); }
      catch (error) { toast(errorText(error)); }
    };
  } catch (error) { toast(errorText(error)); }
}
async function menuAdminPanel() {
  const host = document.getElementById("dashContent");
  if (!host || !restaurant) return;
  host.innerHTML = '<div class="panel">جاري تحميل المنيو…</div>';
  try {
    const [categorySnap, itemSnap] = await Promise.all([
      getDocs(query(collection(db, "categories"), where("restaurantId", "==", restaurant.id))),
      getDocs(query(collection(db, "menuItems"), where("restaurantId", "==", restaurant.id)))
    ]);
    categories = categorySnap.docs.map(item => ({ id: item.id, ...item.data() }));
    menuItems = itemSnap.docs.map(item => ({ id: item.id, ...item.data() }));
    host.innerHTML = `<div class="row"><h2>أقسام ووجبات المنيو</h2><div><button class="btn light" id="addCategory">إضافة قسم</button> <button class="btn" id="addFood">إضافة وجبة</button></div></div><div class="panel" style="margin-top:14px"><h3>الأقسام</h3>${categories.length ? categories.map(category => `<span class="pill" style="margin:4px">${esc(category.name)}</span>`).join("") : '<p class="muted">أضف أول قسم للمنيو.</p>'}<hr><h3>الوجبات</h3>${menuItems.map(item => `<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${esc(item.name)}</b><div class="muted">${money(item.price)} · ${item.available === false ? "مخفية" : "متاحة"}</div></div><button class="btn light" data-edit-food="${item.id}">تعديل</button></div>`).join("") || '<p class="muted">لا توجد وجبات بعد.</p>'}</div>`;
    document.getElementById("addCategory").onclick = addCategory;
    document.getElementById("addFood").onclick = () => foodForm();
    host.querySelectorAll("[data-edit-food]").forEach(button => button.onclick = () => foodForm(menuItems.find(item => item.id === button.dataset.editFood)));
  } catch (error) { console.error(error); host.innerHTML = `<div class="panel">تعذر تحميل المنيو: ${esc(errorText(error))}</div>`; }
}
function addCategory() {
  modal(`<h2>إضافة قسم</h2><form id="catForm"><div class="field"><label>اسم القسم</label><input name="name" required maxlength="50"></div><button class="btn" style="width:100%">حفظ</button></form>`);
  document.getElementById("catForm").onsubmit = async event => {
    event.preventDefault();
    try { await addDoc(collection(db, "categories"), { restaurantId: restaurant.id, name: new FormData(event.currentTarget).get("name").trim(), createdAt: serverTimestamp() }); closeModal(); toast("تمت إضافة القسم"); await menuAdminPanel(); }
    catch (error) { toast(errorText(error)); }
  };
}
function foodForm(item = {}) {
  modal(`<h2>${item.id ? "تعديل وجبة" : "إضافة وجبة"}</h2><form id="foodForm"><div class="field"><label>اسم الوجبة</label><input name="name" required value="${esc(item.name || "")}"></div><div class="field"><label>القسم</label><select name="categoryId"><option value="">بدون قسم</option>${categories.map(category => `<option value="${category.id}" ${item.categoryId === category.id ? "selected" : ""}>${esc(category.name)}</option>`).join("")}</select></div><div class="two"><div class="field"><label>السعر بالدينار</label><input name="price" type="number" min="0" required value="${Number(item.price || 0) || ""}"></div><div class="field"><label>رابط صورة الوجبة</label><input name="image" type="url" placeholder="https://..." value="${esc(item.image || "")}"></div></div><div class="field"><label>الوصف</label><textarea name="description">${esc(item.description || "")}</textarea></div><label><input type="checkbox" name="available" ${item.available !== false ? "checked" : ""}> متاحة للطلب</label><button class="btn" style="width:100%;margin-top:14px">حفظ الوجبة</button></form>`);
  document.getElementById("foodForm").onsubmit = async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = { restaurantId: restaurant.id, name: form.get("name").trim(), categoryId: form.get("categoryId"), price: Number(form.get("price")), image: form.get("image").trim(), description: form.get("description").trim(), available: form.has("available"), updatedAt: serverTimestamp() };
    try {
      if (item.id) await updateDoc(doc(db, "menuItems", item.id), data);
      else await addDoc(collection(db, "menuItems"), { ...data, createdAt: serverTimestamp() });
      closeModal(); toast("تم حفظ الوجبة"); await menuAdminPanel();
    } catch (error) { toast(errorText(error)); }
  };
}
function settingsPanel() {
  const host = document.getElementById("dashContent");
  host.innerHTML = `<form class="panel" id="settingsForm"><h2>إعدادات المطعم</h2><div class="two"><div class="field"><label>اسم المطعم</label><input name="name" value="${esc(restaurant.name)}" required></div><div class="field"><label>رقم واتساب لاستلام التنبيهات</label><input name="notifyPhone" value="${esc(restaurant.notifyPhone || restaurant.phone || "")}" placeholder="9647xxxxxxxxx"></div><div class="field"><label>رابط الشعار</label><input name="logo" value="${esc(restaurant.logo || "")}" placeholder="https://..."></div><div class="field"><label>رابط صورة الغلاف</label><input name="cover" value="${esc(restaurant.cover || "")}" placeholder="https://..."></div><div class="field"><label>الحد الأدنى للطلب</label><input name="minOrder" type="number" min="0" value="${Number(restaurant.minOrder || 0)}"></div><div class="field"><label>أجور التوصيل الافتراضية</label><input name="deliveryFee" type="number" min="0" value="${Number(restaurant.deliveryFee || 0)}"></div></div><div class="field"><label>وصف المطعم</label><textarea name="description">${esc(restaurant.description || "")}</textarea></div><button class="btn">حفظ الإعدادات</button><p class="muted">رابط المنيو: ${location.origin + location.pathname}#/store/${restaurant.id}</p></form>`;
  document.getElementById("settingsForm").onsubmit = async event => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    try {
      await updateDoc(doc(db, "restaurants", restaurant.id), { name: form.get("name").trim(), notifyPhone: form.get("notifyPhone").trim(), logo: form.get("logo").trim(), cover: form.get("cover").trim(), minOrder: Number(form.get("minOrder") || 0), deliveryFee: Number(form.get("deliveryFee") || 0), description: form.get("description").trim() });
      await loadProfile(); toast("تم حفظ الإعدادات");
    } catch (error) { toast(errorText(error)); }
  };
}
function subscriptionInfo() {
  modal(`<h2>اشتراك المطعم</h2><p>المنصة تعمل بنظام الاشتراك الشهري.</p><p class="muted">يتم تفعيل الاشتراك من مدير المنصة بعد استلام الدفع والتحقق منه.</p><p>حالة الاشتراك: <b>${restaurant.subscriptionStatus === "active" ? "فعال" : "غير فعال"}</b></p><button class="btn" id="closeSubscription">حسناً</button>`);
  document.getElementById("closeSubscription").onclick = closeModal;
}
async function adminDashboard() {
  shell('<section class="section"><div class="wrap"><div class="panel">جاري تحميل لوحة المدير…</div></div></section>');
  try {
    const snap = await getDocs(query(collection(db, "restaurants"), orderBy("createdAt", "desc"), limit(200)));
    const rows = snap.docs.map(item => ({ id: item.id, ...item.data() }));
    shell(`${hero("لوحة مدير المنصة", "إدارة المطاعم والاشتراكات والموافقة على الحسابات.", '<button class="btn light" id="adminLogout">تسجيل خروج</button>')}<section class="section"><div class="wrap"><div class="three"><div class="stat">إجمالي المطاعم<strong>${rows.length}</strong></div><div class="stat">بانتظار الموافقة<strong>${rows.filter(row => row.status === "pending").length}</strong></div><div class="stat">اشتراكات فعالة<strong>${rows.filter(row => row.subscriptionStatus === "active").length}</strong></div></div><div class="panel tablewrap" style="margin-top:18px"><table><thead><tr><th>المطعم</th><th>صاحب المطعم</th><th>الهاتف</th><th>الحالة</th><th>الاشتراك</th><th>إجراءات</th></tr></thead><tbody>${rows.map(row => `<tr><td>${esc(row.name)}</td><td>${esc(row.ownerName)}</td><td>${esc(row.phone)}</td><td>${row.status === "active" ? "مفعل" : "بانتظار"}</td><td>${row.subscriptionStatus === "active" ? "فعال" : "غير فعال"}</td><td><button class="btn light" data-admin-restaurant="${row.id}">إدارة</button></td></tr>`).join("")}</tbody></table></div></div></section>`);
    document.getElementById("adminLogout").onclick = logout;
    document.querySelectorAll("[data-admin-restaurant]").forEach(button => button.onclick = () => adminRestaurant(button.dataset.adminRestaurant));
  } catch (error) { console.error(error); shell(`<section class="section"><div class="wrap"><div class="panel">تعذر تحميل لوحة المدير: ${esc(errorText(error))}</div></div></section>`); }
}
async function adminRestaurant(id) {
  try {
    const snap = await getDoc(doc(db, "restaurants", id)); if (!snap.exists()) return;
    const item = snap.data();
    modal(`<h2>${esc(item.name)}</h2><p>${esc(item.ownerName)} · ${esc(item.phone)}</p><div class="field"><label>حالة المطعم</label><select id="rStatus"><option value="pending" ${item.status === "pending" ? "selected" : ""}>بانتظار</option><option value="active" ${item.status === "active" ? "selected" : ""}>مفعل</option><option value="suspended" ${item.status === "suspended" ? "selected" : ""}>موقوف</option></select></div><div class="field"><label>حالة الاشتراك</label><select id="sStatus"><option value="inactive" ${item.subscriptionStatus === "inactive" ? "selected" : ""}>غير فعال</option><option value="active" ${item.subscriptionStatus === "active" ? "selected" : ""}>فعال</option><option value="expired" ${item.subscriptionStatus === "expired" ? "selected" : ""}>منتهي</option></select></div><div class="field"><label>مدة الاشتراك بالأيام</label><input id="sDays" type="number" min="1" value="30"></div><button class="btn" id="saveAdminRestaurant" style="width:100%">حفظ التغييرات</button>`);
    document.getElementById("saveAdminRestaurant").onclick = async () => {
      const status = document.getElementById("rStatus").value;
      const subscriptionStatus = document.getElementById("sStatus").value;
      const days = Number(document.getElementById("sDays").value || 30);
      const update = { status, subscriptionStatus, updatedAt: serverTimestamp() };
      if (subscriptionStatus === "active") update.subscriptionEnd = new Date(Date.now() + days * 86400000);
      try { await updateDoc(doc(db, "restaurants", id), update); closeModal(); toast("تم تحديث المطعم"); await adminDashboard(); }
      catch (error) { toast(errorText(error)); }
    };
  } catch (error) { toast(errorText(error)); }
}

async function publicStore(id) {
  shell('<section class="section"><div class="wrap"><div class="panel">جاري تحميل المنيو…</div></div></section>');
  try {
    const snap = await getDoc(doc(db, "restaurants", id));
    if (!snap.exists()) { shell('<div class="wrap section"><div class="panel empty">المطعم غير موجود.</div></div>'); return; }
    restaurant = { id, ...snap.data() };
    if (restaurant.status !== "active" || restaurant.subscriptionStatus !== "active") { shell(`${hero(esc(restaurant.name), "هذا المنيو غير متاح حالياً.")}<div class="wrap section"><div class="panel empty">المطعم غير مفعل أو يحتاج إلى تجديد الاشتراك.</div></div>`); return; }
    const [categorySnap, itemSnap] = await Promise.all([
      getDocs(query(collection(db, "categories"), where("restaurantId", "==", id))),
      getDocs(query(collection(db, "menuItems"), where("restaurantId", "==", id), where("available", "==", true)))
    ]);
    categories = categorySnap.docs.map(item => ({ id: item.id, ...item.data() }));
    menuItems = itemSnap.docs.map(item => ({ id: item.id, ...item.data() }));
    cart = []; activeCategory = "الكل";
    shell(`<section class="hero" style="background:${esc(restaurant.theme?.primary || "#123b32")}"><div class="wrap">${restaurant.cover ? `<img src="${esc(restaurant.cover)}" style="width:100%;height:170px;object-fit:cover;border-radius:18px;margin-bottom:16px">` : ""}<div class="row"><div>${restaurant.logo ? `<img src="${esc(restaurant.logo)}" style="width:64px;height:64px;object-fit:cover;border-radius:18px">` : ""}<h1>${esc(restaurant.name)}</h1><p>${esc(restaurant.description || "أهلاً بيكم، اختاروا طلبكم من المنيو")}</p></div><span class="pill">متاح للطلب</span></div><p style="margin-top:12px">📍 ${esc(restaurant.area || "")}</p></div></section><section class="section"><div class="wrap"><div class="categorybar"><button class="catbtn active" data-cat="الكل">الكل</button>${categories.map(category => `<button class="catbtn" data-cat="${category.id}">${esc(category.name)}</button>`).join("")}</div><div class="grid" id="foodGrid"></div></div></section><button class="btn gold cartfloat" id="cartOpen">🛒 السلة (<span id="cartCount">0</span>) · <span id="cartTotal">0 د.ع</span></button>`);
    document.querySelectorAll("[data-cat]").forEach(button => button.onclick = () => { activeCategory = button.dataset.cat; document.querySelectorAll("[data-cat]").forEach(item => item.classList.toggle("active", item === button)); renderFoods(); });
    document.getElementById("cartOpen").onclick = showCart;
    renderFoods();
  } catch (error) { console.error(error); shell(`<section class="section"><div class="wrap"><div class="panel">تعذر تحميل المنيو: ${esc(errorText(error))}</div></div></section>`); }
}
function renderFoods() {
  const grid = document.getElementById("foodGrid"); if (!grid) return;
  const list = menuItems.filter(item => activeCategory === "الكل" || item.categoryId === activeCategory);
  grid.innerHTML = list.map(item => `<article class="card">${item.image ? `<img class="foodimg" src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy">` : '<div class="foodimg" style="display:grid;place-items:center;font-size:42px">🍽️</div>'}<div class="cardbody"><p class="foodtitle">${esc(item.name)}</p><p class="fooddesc">${esc(item.description || "")}</p><div class="foodfoot"><span class="price">${money(item.price)}</span><button class="btn" data-add-cart="${item.id}">أضف +</button></div></div></article>`).join("") || '<div class="panel empty">لا توجد وجبات بهذا القسم.</div>';
  grid.querySelectorAll("[data-add-cart]").forEach(button => button.onclick = () => addCart(button.dataset.addCart));
}
function addCart(id) {
  const item = menuItems.find(row => row.id === id); if (!item) return;
  const old = cart.find(row => row.id === id);
  if (old) old.qty++; else cart.push({ id: item.id, name: item.name, price: Number(item.price), qty: 1 });
  updateCartBadge(); toast("أضيفت إلى السلة");
}
function updateCartBadge() {
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const total = cart.reduce((sum, item) => sum + item.qty * item.price, 0);
  const countEl = document.getElementById("cartCount"); const totalEl = document.getElementById("cartTotal");
  if (countEl) countEl.textContent = count; if (totalEl) totalEl.textContent = money(total);
}
function changeQty(id, amount) { const item = cart.find(row => row.id === id); if (item) item.qty += amount; cart = cart.filter(row => row.qty > 0); showCart(); }
function showCart() {
  const subtotal = cart.reduce((sum, item) => sum + item.qty * item.price, 0); const fee = Number(restaurant.deliveryFee || 0);
  modal(`<div class="row"><h2>سلة الطلبات</h2><button class="btn light" id="closeCart">إغلاق</button></div>${cart.length ? cart.map(item => `<div class="cartitem"><div><b>${esc(item.name)}</b><div class="muted">${money(item.price)} للواحد</div></div><div class="qty"><button data-qty="${item.id}" data-amount="-1">−</button><b>${item.qty}</b><button data-qty="${item.id}" data-amount="1">+</button></div></div>`).join("") : '<div class="empty">السلة فارغة</div>'}<div class="row" style="margin-top:14px"><span>المجموع</span><b>${money(subtotal)}</b></div><div class="row"><span>التوصيل</span><b>${money(fee)}</b></div><div class="row" style="font-size:19px;margin:12px 0"><b>الإجمالي</b><b>${money(subtotal + fee)}</b></div>${cart.length ? '<button class="btn" id="checkoutBtn" style="width:100%">إكمال الطلب</button>' : ""}`);
  document.getElementById("closeCart").onclick = closeModal;
  modalRoot.querySelectorAll("[data-qty]").forEach(button => button.onclick = () => changeQty(button.dataset.qty, Number(button.dataset.amount)));
  const checkoutButton = document.getElementById("checkoutBtn"); if (checkoutButton) checkoutButton.onclick = checkout;
}
function checkout() {
  if (!cart.length) return;
  const subtotal = cart.reduce((sum, item) => sum + item.qty * item.price, 0); const fee = Number(restaurant.deliveryFee || 0);
  modal(`<h2>تأكيد الطلب</h2><form id="checkoutForm"><div class="field"><label>الاسم الكامل</label><input name="name" required maxlength="80"></div><div class="field"><label>رقم الهاتف</label><input name="phone" required inputmode="tel" placeholder="07xxxxxxxxx"></div><div class="field"><label>العنوان بالتفصيل</label><textarea name="address" rows="3" required></textarea></div><div class="field"><label>ملاحظات للطلب (اختياري)</label><textarea name="notes" rows="2"></textarea></div><div class="notice">الدفع عند الاستلام. الإجمالي: <b>${money(subtotal + fee)}</b></div><button class="btn" style="width:100%;margin-top:14px">إرسال الطلب</button></form>`);
  document.getElementById("checkoutForm").onsubmit = submitOrder;
}
async function submitOrder(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget); const subtotal = cart.reduce((sum, item) => sum + item.qty * item.price, 0); const fee = Number(restaurant.deliveryFee || 0);
  if (subtotal < Number(restaurant.minOrder || 0)) { toast("قيمة الطلب أقل من الحد الأدنى"); return; }
  const order = { restaurantId: restaurant.id, restaurantName: restaurant.name, customer: { name: form.get("name").trim(), phone: form.get("phone").trim(), address: form.get("address").trim(), notes: form.get("notes").trim() }, items: cart.map(item => ({ id: item.id, name: item.name, price: item.price, qty: item.qty })), subtotal, deliveryFee: fee, total: subtotal + fee, status: "pending", createdAt: serverTimestamp(), notificationStatus: "queued" };
  try {
    const ref = await addDoc(collection(db, "orders"), order); cart = []; closeModal();
    shell(`${hero("تم استلام طلبك بنجاح 🎉", `شكراً لطلبك من ${esc(restaurant.name)}`)}<section class="section"><div class="wrap"><div class="panel empty"><h2>رقم طلبك: ${ref.id.slice(-7).toUpperCase()}</h2><p>تم إرسال الطلب إلى المطعم. سيقوم المطعم بالتواصل معك لتأكيد التفاصيل.</p><button class="btn" id="homeAfterOrder">العودة للرئيسية</button></div></div></section>`);
    document.getElementById("homeAfterOrder").onclick = () => go("/");
  } catch (error) { console.error(error); toast(errorText(error)); }
}
async function logout() {
  try { await signOut(auth); currentUser = null; userProfile = null; restaurant = null; go("/"); }
  catch (error) { toast(errorText(error)); }
}
window.logout = logout;
async function route() {
  const parts = routeParts();
  if (!parts.length) { publicHome(); return; }
  if (parts[0] === "register") { registerPage(); return; }
  if (parts[0] === "login") { loginPage(); return; }
  if (parts[0] === "dashboard") { await dashboard(); return; }
  if (parts[0] === "store" && parts[1]) { await publicStore(parts[1]); return; }
  shell('<section class="section"><div class="wrap"><div class="panel">الصفحة غير موجودة.</div></div></section>');
}
// اربط أزرار شريط التنقل إذا كانت موجودة في index.html؛ لا توقف بقية التطبيق إذا غاب أحدها.
const navLogin = document.getElementById("navLogin");
const navRegister = document.getElementById("navRegister");
if (navLogin) navLogin.addEventListener("click", event => { event.preventDefault(); go("/login"); });
if (navRegister) navRegister.addEventListener("click", event => { event.preventDefault(); go("/register"); });
window.addEventListener("hashchange", route);
onAuthStateChanged(auth, user => {
  currentUser = user;
  if (routeParts()[0] === "dashboard") dashboard();
});
// عرض الصفحة الحالية بعد تحميل الملف.
route().catch(error => {
  console.error("خطأ أثناء فتح الصفحة:", error);
  if (appEl) appEl.innerHTML = `<section class="section"><div class="wrap"><div class="panel">تعذر فتح الصفحة. حدّث الموقع وتأكد من اتصال الإنترنت.</div></div></section>`;
});
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
