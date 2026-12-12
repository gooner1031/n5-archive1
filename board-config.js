/* 掲示板の設定。Firebase の「ウェブアプリ」の設定値を firebase に入れると掲示板が開きます。
   null のままだと、今まで通り「準備中」の案内が出ます。
   apiKey などはブラウザに公開して大丈夫な値です（書き込みのルールは firestore.rules で守ります）。
   adminUids：投稿を削除できる運営者のID。掲示板の一番下「運営者ログイン」でログインすると表示されます。
   ここと firestore.rules の両方に同じIDを入れます。 */
window.N5_BOARD = {
  firebase: {
    apiKey: "AIzaSyArD5DhF5FPBSNgGhdpgL4D3lq8L5Ukbl0",
    authDomain: "n5-board.firebaseapp.com",
    projectId: "n5-board",
    storageBucket: "n5-board.firebasestorage.app",
    messagingSenderId: "172772946959",
    appId: "1:172772946959:web:570d1ebf2c578b7e21df7a"
  },
  adminUids: ['qG440Yk4W1SxGLd0uOVQNByBwsi1']
};
