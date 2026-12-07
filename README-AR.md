# منيو مطاعم — مشروع المنصة

منصة طلبات إلكترونية متعددة المطاعم (Multi-tenant) بواجهة عربية RTL، واجهة مطعم، ولوحة مدير، وسلة طلبات، ووظيفة إشعار واتساب.

## مهم قبل النشر
هذه حزمة مصدر كاملة قابلة للربط والنشر، لكنها **لن تعمل إنتاجياً قبل إضافة إعدادات Firebase وربط WhatsApp Cloud API**. لا تضع مفاتيح واتساب أو أسرار الخادم داخل `public/app.js`.

## محتويات المشروع
- `public/`: واجهة المنصة، التسجيل، منيو المطعم، السلة، ولوحة التحكم.
- `functions/`: وظيفة سحابية ترسل إشعار WhatsApp عند إنشاء طلب.
- `firestore.rules`: قواعد صلاحيات قاعدة البيانات.
- `firebase.json`: إعدادات الاستضافة والوظائف.

## 1) إنشاء مشروع Firebase
1. افتح https://console.firebase.google.com وأنشئ مشروعاً باسم `menu-restaurants`.
2. أضف تطبيق Web وانسخ إعدادات Firebase.
3. فعّل Authentication ثم Email/Password.
4. أنشئ Firestore Database واختر منطقة قريبة مناسبة (يفضل نفس منطقة Functions المدعومة).
5. افتح `public/app.js` واستبدل القيم `YOUR_...` بإعدادات تطبيقك.
6. في Firestore > Rules انشر محتوى `firestore.rules`.

## 2) تعيين مدير المنصة
لأمان المنصة لا يوجد زر عام يجعل أي شخص مديراً. يجب تعيين Custom Claim من بيئة موثوقة باستخدام Firebase Admin SDK، مرة واحدة، بعد إنشاء حساب المدير في Authentication.

مثال Node.js ينفذ محلياً في بيئة آمنة بعد إعداد Service Account:
```js
const admin = require("firebase-admin");
admin.initializeApp({ credential: admin.credential.cert(require("./service-account.json")) });
const user = await admin.auth().getUserByEmail("YOUR_ADMIN_EMAIL");
await admin.auth().setCustomUserClaims(user.uid, { admin: true });
console.log("Admin claim assigned");
```
لا ترفع `service-account.json` إلى GitHub ولا ترسله لأي شخص. بعد تعيين الصلاحية سجّل خروج المدير ثم ادخل مجدداً.

## 3) إعداد واتساب
وظيفة الإشعار تستخدم WhatsApp Cloud API من Meta. يلزم:
- حساب Meta Business مُعدّ وWhatsApp Business Platform.
- رقم إرسال معتمد ومعرّف Phone Number ID.
- Access Token صالح محفوظ كـ Firebase Secret.
- قالب رسالة (Message Template) معتمد باللغة العربية باسم مطابق للمتغير `WHATSAPP_TEMPLATE_NAME`.
- موافقة/اشتراك صاحب المطعم في تلقي إشعارات واتساب.

قالب مقترح لإنشائه واعتماده في Meta:
`طلب جديد لمطعم {{1}}. الزبون: {{2}}. الهاتف: {{3}}. الطلب: {{4}}. الإجمالي: {{5}} دينار عراقي.`

بعد تهيئة Firebase CLI ونشر الوظائف، عيّن الأسرار:
```bash
firebase functions:secrets:set WHATSAPP_ACCESS_TOKEN
firebase functions:secrets:set WHATSAPP_PHONE_NUMBER_ID
firebase functions:secrets:set WHATSAPP_TEMPLATE_NAME
```
ثم انشر:
```bash
firebase deploy --only functions
```
**تنبيه:** رسائل بدء المحادثة التجارية تتطلب قالباً معتمداً، كما يجب احترام موافقة المستلم وسياسات Meta. الوظيفة ترسل إشعاراً لصاحب المطعم إلى رقم التنبيهات المسجل في إعداداته.

## 4) النشر
يتطلب النشر الأولي جهازاً عليه Node.js وFirebase CLI:
```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy
```
في `firebase use --add` اختر مشروع Firebase الصحيح. أو انسخ `.firebaserc.example` إلى `.firebaserc` وضع معرّف مشروعك.

## 5) إنشاء أول مدير
- أنشئ حساباً عادياً من صفحة التسجيل.
- عيّن له Custom Claim كما في الخطوة (2).
- سجّل خروجاً ثم دخولاً.
- افتح لوحة المدير من `#/dashboard`.
- وافق على حسابات المطاعم وفعّل اشتراكاتها.

## ملاحظات تشغيلية مهمة
- الاشتراك في هذه النسخة يفعّله المدير يدوياً بعد استلام الدفع والتحقق منه. لم يتم ربط بوابة دفع إلكترونية.
- مدة الاشتراك يمكن إدخالها من لوحة المدير بالأيام.
- أسعار المنتجات والإجماليات يجب إعادة التحقق منها خادمياً قبل الاعتماد التجاري. هذه النسخة الأولية تعتمد تحققاً أساسياً في Firestore، ولا تعتبر نظام محاسبة نهائياً.
- رفع الصور حالياً عبر روابط صور عامة. لإدارة صور آمنة ومباشرة أضف Firebase Storage مع قواعده.
- أضف سياسة خصوصية وشروط استخدام وبيانات تواصل قبل فتح التسجيل للعامة.
- فعّل App Check وقيود المعدل ومكافحة الطلبات المزعجة قبل الإطلاق التجاري.
- أنشئ فهارس Firestore عند طلب Firebase ذلك، خصوصاً استعلامات الطلبات.

## الاستخدام من الهاتف
يمكن تعديل الملفات عبر GitHub أو محرر ملفات Android، لكن إعداد Firebase CLI والأسرار والنشر الأولي أسهل من كمبيوتر. يمكن تنفيذ النشر من GitHub Actions بعد إعداد أسرار المستودع بشكل صحيح.
