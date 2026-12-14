/* Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹) 에 나오는 firebaseConfig 값을 그대로 붙여 넣어요.
   이 값은 공개되어도 괜찮아요. (데이터 보호는 Firestore 보안 규칙이 맡아요)
   값을 넣기 전에는 게임이 '혼자 하기 모드'로 실행되고, 기록은 어디에도 저장되지 않아요. */
window.FIREBASE_CONFIG = {
  apiKey: "여기에_apiKey",
  authDomain: "여기에_authDomain",
  projectId: "여기에_projectId",
  storageBucket: "여기에_storageBucket",
  messagingSenderId: "여기에_messagingSenderId",
  appId: "여기에_appId"
};
