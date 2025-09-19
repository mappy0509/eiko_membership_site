// --- グローバル変数 ---
let db, auth, appId, signInAnonymously;
let mainContent, navButtons, currentUser;

// --- 初期化処理 ---
// HTML側でFirebaseの初期化が終わってから実行されるようにする
document.addEventListener('DOMContentLoaded', () => {
    // グローバル変数が設定されるまで少し待つ
    const interval = setInterval(() => {
        if (window.db && window.auth && window.appId && window.signInAnonymously) {
            clearInterval(interval);

            // グローバル変数を設定
            db = window.db;
            auth = window.auth;
            appId = window.appId;
            signInAnonymously = window.signInAnonymously;

            // DOM要素の取得
            mainContent = document.getElementById('main-content');
            navButtons = document.querySelectorAll('.nav-button');
            
            // アプリケーションを開始
            initializeApp();
        }
    }, 100);
});

async function initializeApp() {
    try {
        // 匿名でサインイン
        await signInAnonymously(auth);
        const userId = auth.currentUser.uid;
        if (!userId) {
            mainContent.innerHTML = `<p class="text-red-500 text-center">認証に失敗しました。ページを再読み込みしてください。</p>`;
            return;
        }

        // ユーザー情報を取得
        currentUser = await getOrGenerateUserData(userId);
        
        // ローディング表示を消して、最初のページを表示
        const loadingEl = document.getElementById('loading');
        if(loadingEl) loadingEl.style.display = 'none';
        
        navigate('membership');
        
        // イベントリスナーを設定
        setupEventListeners();

    } catch (error) {
        console.error("Initialization Error: ", error);
        mainContent.innerHTML = `<p class="text-red-500 text-center">アプリケーションの初期化中にエラーが発生しました。Firebaseのプロジェクト設定が正しいか確認してください。</p>`;
    }
}

// --- Firestore関連の関数 ---

// 12桁のランダムな会員番号を生成する関数
function generateMemberNumber() {
    let number = '';
    for (let i = 0; i < 3; i++) {
        number += Math.floor(1000 + Math.random() * 9000).toString();
    }
    return number.match(/.{1,4}/g).join(' ');
}

// ユーザー情報をFirestoreから取得または新規作成する関数
async function getOrGenerateUserData(userId) {
    // Firestoreライブラリのインポート
    const { getDoc, setDoc, doc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
    
    // ユーザーデータの参照先を定義
    const userDocRef = doc(db, `artifacts/${appId}/users/${userId}/profile`, 'data');

    // ドキュメントを取得
    const docSnap = await getDoc(userDocRef);

    if (docSnap.exists()) {
        // データが存在すれば、それを返す
        return docSnap.data();
    } else {
        // データがない場合は新規作成
        const newUser = {
            name: "山田 太郎", // 将来的には登録画面で入力
            memberSince: new Date().getFullYear(),
            rank: "レギュラー会員",
            number: generateMemberNumber(),
            userId: userId // ユーザーIDも保存しておく
        };
        // Firestoreに新しいユーザーデータを保存
        await setDoc(userDocRef, newUser);
        return newUser;
    }
}

// ユーザー情報を更新する関数
async function updateUserData(userId, newData) {
    const { setDoc, doc } = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
    const userDocRef = doc(db, `artifacts/${appId}/users/${userId}/profile`, 'data');
    await setDoc(userDocRef, newData, { merge: true });
}

// --- ユーティリティ関数 ---
function showToast(message) {
    const toastId = 'toast-notification';
    // 既存のトーストを削除
    const existingToast = document.getElementById(toastId);
    if (existingToast) {
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.id = toastId;
    toast.textContent = message;
    toast.className = 'fixed bottom-20 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-5 py-3 rounded-lg shadow-lg text-sm z-50';
    
    // フェードイン・アウト用のスタイル
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease-in-out';

    document.body.appendChild(toast);

    // フェードイン
    setTimeout(() => {
        toast.style.opacity = '1';
    }, 10);

    // フェードアウトして削除
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.addEventListener('transitionend', () => toast.remove());
    }, 2500);
}


// --- ページコンテンツの定義 ---

const pages = {
    membership: (user) => `
        <div class="space-y-6 animate-fade-in">
            <h2 class="text-2xl font-bold text-gray-800">電子会員証</h2>
            <div class="bg-gradient-to-br from-green-500 to-green-700 text-white rounded-xl shadow-lg p-6">
                <div class="flex justify-between items-start">
                    <div>
                        <p class="text-sm opacity-80">MEMBER SINCE ${user.memberSince}</p>
                        <p class="text-2xl font-bold tracking-wider">${user.name} 様</p>
                    </div>
                    <div class="text-right">
                        <p class="text-sm font-semibold bg-white text-green-600 px-3 py-1 rounded-full">${user.rank}</p>
                    </div>
                </div>
                <div class="mt-6 text-center">
                    <p class="text-sm opacity-80 mb-1">会員番号</p>
                    <p class="text-lg font-mono tracking-widest">${user.number}</p>
                </div>
            </div>
            <div class="bg-white rounded-lg p-6 text-center border">
                <p class="text-gray-600 mb-4">店頭でのお会計時にご提示ください</p>
                <div id="qrcode" class="flex justify-center p-2 bg-white rounded-lg"></div>
            </div>
             <div class="text-center">
                <button class="bg-green-600 text-white font-bold py-3 px-6 rounded-lg shadow-md hover:bg-green-700 transition-colors">
                    会員特典を確認する
                </button>
            </div>
        </div>
    `,
    store: `
        <div class="space-y-6 animate-fade-in">
            <h2 class="text-2xl font-bold text-gray-800">オンラインストア</h2>
            <div class="relative">
                <input type="text" placeholder="商品を探す" class="w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </div>
            <div>
                <div class="flex border-b overflow-x-auto">
                    <button class="tab-button tab-active py-2 px-4 font-semibold flex-shrink-0">おすすめ</button>
                    <button class="tab-button text-gray-500 py-2 px-4 font-semibold flex-shrink-0">お米</button>
                    <button class="tab-button text-gray-500 py-2 px-4 font-semibold flex-shrink-0">野菜</button>
                    <button class="tab-button text-gray-500 py-2 px-4 font-semibold flex-shrink-0">その他</button>
                </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div class="bg-white border rounded-lg overflow-hidden shadow-sm">
                    <img src="https://placehold.co/300x200/e2e8f0/94a3b8?text=新潟産コシヒカリ" alt="商品画像" class="w-full h-32 object-cover">
                    <div class="p-3">
                        <h3 class="font-bold text-gray-800 text-sm">新潟産コシヒカリ 5kg</h3>
                        <p class="text-xs text-gray-500 line-through">¥2,500</p>
                        <p class="text-md font-bold text-green-600">¥2,300 <span class="text-xs font-normal text-gray-600">(会員)</span></p>
                    </div>
                </div>
                <div class="bg-white border rounded-lg overflow-hidden shadow-sm">
                    <img src="https://placehold.co/300x200/e2e8f0/94a3b8?text=旬の野菜セット" alt="商品画像" class="w-full h-32 object-cover">
                    <div class="p-3">
                        <h3 class="font-bold text-gray-800 text-sm">旬の野菜セット(5種)</h3>
                        <p class="text-xs text-gray-500 line-through">¥1,800</p>
                        <p class="text-md font-bold text-green-600">¥1,650 <span class="text-xs font-normal text-gray-600">(会員)</span></p>
                    </div>
                </div>
            </div>
        </div>
    `,
    mypage: `
        <div class="space-y-6 animate-fade-in">
            <h2 class="text-2xl font-bold text-gray-800">マイページ</h2>
            <div class="bg-white rounded-lg border">
                <a href="#" id="edit-profile-button" class="flex items-center justify-between p-4 border-b hover:bg-gray-50">
                    <div class="flex items-center space-x-3">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-cog text-gray-500"><circle cx="18" cy="15" r="3"/><circle cx="9" cy="7" r="4"/><path d="M2 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="m21.7 16.4-.9-.3"/><path d="m15.2 13.9-.9-.3"/><path d="m15.2 16.1.9-.3"/><path d="m21.7 13.6.9-.3"/><path d="m19.6 18.7.4.8"/><path d="m16.8 12.3.4.8"/><path d="m19.6 11.3-.4.8"/><path d="m16.8 17.7-.4.8"/></svg>
                        <span>会員情報の確認・変更</span>
                    </div>
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-gray-400"><path d="m9 18 6-6-6-6"/></svg>
                </a>
                 <a href="#" class="flex items-center justify-between p-4 border-b hover:bg-gray-50">
                    <div class="flex items-center space-x-3">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-history text-gray-500"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>
                        <span>購入履歴</span>
                    </div>
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-gray-400"><path d="m9 18 6-6-6-6"/></svg>
                </a>
                 <a href="#" class="flex items-center justify-between p-4 hover:bg-gray-50">
                    <div class="flex items-center space-x-3">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-log-out text-gray-500"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
                        <span>ログアウト</span>
                    </div>
                     <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right text-gray-400"><path d="m9 18 6-6-6-6"/></svg>
                </a>
            </div>
        </div>
    `,
    editProfile: (user) => `
        <div class="space-y-6 animate-fade-in">
            <h2 class="text-2xl font-bold text-gray-800">会員情報の変更</h2>
            <div class="bg-white rounded-lg border p-6 space-y-4">
                <div>
                    <label for="name-input" class="block text-sm font-medium text-gray-700">お名前</label>
                    <input type="text" id="name-input" value="${user.name}" class="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-green-500 focus:border-green-500 sm:text-sm">
                </div>
                <div class="flex justify-end space-x-3 pt-2">
                    <button id="cancel-edit-button" class="bg-gray-200 text-gray-800 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors">キャンセル</button>
                    <button id="save-profile-button" class="bg-green-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md hover:bg-green-700 transition-colors">保存する</button>
                </div>
            </div>
        </div>
    `
};

// --- ナビゲーションとページ描画 ---

function navigate(page) {
    if (!pages[page]) return;

    if (page === 'membership' || page === 'editProfile') {
        mainContent.innerHTML = pages[page](currentUser);
    } else {
        mainContent.innerHTML = pages[page];
    }
    updateActiveNav(page);
    setupPageSpecificEventListeners(page);
}

function updateActiveNav(page) {
    navButtons.forEach(button => {
        button.classList.toggle('text-green-600', button.dataset.page === page);
    });
}

function setupPageSpecificEventListeners(page) {
    if (page === 'membership') {
        const qrcodeContainer = document.getElementById('qrcode');
        if (qrcodeContainer) {
            qrcodeContainer.innerHTML = ''; // 既存のQRコードをクリア
            new QRCode(qrcodeContainer, {
                text: currentUser.number.replace(/\s/g, ''), // QRコード用にスペースを削除
                width: 200,
                height: 200,
                colorDark : "#000000",
                colorLight : "#ffffff",
                correctLevel : QRCode.CorrectLevel.H
            });
        }
    } else if (page === 'store') {
        const tabButtons = mainContent.querySelectorAll('.tab-button');
        tabButtons.forEach(tab => {
            tab.addEventListener('click', () => {
                tabButtons.forEach(btn => btn.classList.remove('tab-active'));
                tab.classList.add('tab-active');
            });
        });
    } else if (page === 'mypage') {
        const editProfileButton = mainContent.querySelector('#edit-profile-button');
        if(editProfileButton) {
            editProfileButton.addEventListener('click', (e) => {
                e.preventDefault();
                navigate('editProfile');
            });
        }
    } else if (page === 'editProfile') {
        const saveButton = mainContent.querySelector('#save-profile-button');
        const cancelButton = mainContent.querySelector('#cancel-edit-button');
        const nameInput = mainContent.querySelector('#name-input');

        if (saveButton && nameInput) {
            saveButton.addEventListener('click', async () => {
                const newName = nameInput.value.trim();
                if (!newName) {
                    showToast('お名前を入力してください。');
                    return;
                }

                saveButton.textContent = '保存中...';
                saveButton.disabled = true;

                try {
                    await updateUserData(auth.currentUser.uid, { name: newName });
                    currentUser.name = newName; // ローカルのデータを更新
                    showToast('プロフィールを更新しました。');
                    navigate('membership'); // 更新が確認できる会員証ページへ
                } catch (error) {
                    console.error("Profile update failed: ", error);
                    showToast('更新に失敗しました。');
                    saveButton.textContent = '保存する';
                    saveButton.disabled = false;
                }
            });
        }

        if (cancelButton) {
            cancelButton.addEventListener('click', () => navigate('mypage'));
        }
    }
}

// --- イベントリスナー設定 ---

function setupEventListeners() {
    navButtons.forEach(button => {
        button.addEventListener('click', () => {
            navigate(button.dataset.page);
        });
    });
}

