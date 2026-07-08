const SUPABASE_URL = "https://jxnzgrixkizhoafacuuu.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp4bnpncml4a2l6aG9hZmFjdXV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI5ODAxMDEsImV4cCI6MjA5ODU1NjEwMX0.WwFpnqovuX-FjcZRx77bJxyMM068SmN_GmTkq03EPWg";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentTokens = 99999;
let currentChatId = null;
let currentModalCharId = null; 
const chatData = {};
let lastScrollTop = 0; 

const characterGalleries = {};

const characterData = [];

function shuffleArray(array) {
    return array.sort(() => Math.random() - 0.5);
}

function buildMainFeeds() {
    // 💡 인증된 성인이면서 🔞버튼을 켰을 때만 전체 데이터를 보여주고, 그 외는 필터링
    const dataToRender = (isAdultVerified && isAdultVisible) 
        ? characterData 
        : characterData.filter(c => !c.id.includes('adult'));

    // 1. [내가 찜한 작품들] 렌더링 로직
    const favoriteContainer = document.getElementById('favorite-cards');
    if (favoriteContainer) {
        favoriteContainer.innerHTML = '';
        // 캐릭터 데이터 중 좋아요(likes)가 높은 순서대로 5개를 가져와서 띄워줍니다.
        const favoriteData = [...dataToRender].sort((a, b) => b.likes - a.likes).slice(0, 5); 
        
        favoriteData.forEach(char => {
            const card = createHorizontalCard(char, '❤️ 찜');
            favoriteContainer.appendChild(card);
        });
    }

    // 2. [실시간 업로드!] 3xn 렌더링 로직
    const realtimeContainer = document.getElementById('realtime-cards');
    if (realtimeContainer) {
        realtimeContainer.innerHTML = '';
        
        // 새로 만든 작품이 맨 앞에 추가되므로, 그대로 뿌려줍니다.
        const latestData = [...dataToRender]; 
        
        latestData.forEach(char => {
            const card = document.createElement('div');
            card.className = 'realtime-card';
            card.onclick = () => showGallery(char.id);
            
            // 💡 MY 탭과 동일한 구조(작가, 좋아요 포함)로 HTML 뼈대를 변경합니다.
            card.innerHTML = `
                <div class="realtime-img-box">
                    <img src="${char.img}" onerror="this.src='BYU-25.png'">
                    <span style="position: absolute; top: 8px; left: 8px; background: rgba(0,0,0,0.6); color: #fff; font-size: 10px; padding: 3px 6px; border-radius: 4px; font-weight: bold; border: 1px solid #555;">신규</span>
                </div>
                <div class="realtime-info">
                    <div class="realtime-name">${char.name.split(' (')[0]}</div>
                    <div class="realtime-meta">
                        <span class="realtime-author">@${char.author || '웹소설매니아'}</span>
                        <span class="realtime-likes">❤️ ${char.likes || 0}</span>
                    </div>
                </div>
            `;
            realtimeContainer.appendChild(card);
        });
    }
}

function createHorizontalCard(char, badgeText) {
    const div = document.createElement('div');
    div.className = 'character-card tag-trend-card';
    div.onclick = () => showGallery(char.id);
    div.innerHTML = `
        <div class="img-box">
            <img src="${char.img}" onerror="this.src='BYU-25.png'">
            <span class="badge-tag-title">${badgeText}</span>
        </div>
        <div class="char-info-box">
            <div class="char-name">${char.name.split(' (')[0]}</div>
            <div class="char-intro">${char.intro}</div>
        </div>
    `;
    return div;
}

function openSearchPopup() {
    document.getElementById('search-popup').style.display = 'flex';
}

function switchTab(tab) {
    const mainContent = document.getElementById('main-scroll-area');
    const searchIcon = document.getElementById('search-icon');
    const hamburgerIcon = document.querySelector('.hamburger-icon');
    
    const rankingView = document.getElementById('ranking-view');

    if (tab === 'home' && document.getElementById('nav-home').classList.contains('active')) {
        mainContent.scrollTo({ top: 0, behavior: 'smooth' });
        return;
    }

    const homeView = document.getElementById('default-message');
    const subView = document.getElementById('subscribe-view');
    const myView = document.getElementById('my-view');
    const chatGallery = document.getElementById('chat-gallery');
    
    if(window.location.hash !== '') {
        window.location.hash = '';
    }

    document.getElementById('nav-home').classList.remove('active');
    document.getElementById('nav-subscribe').classList.remove('active');
    document.getElementById('nav-my').classList.remove('active');

    homeView.style.display = 'none';
    subView.style.display = 'none';
    myView.style.display = 'none';
    chatGallery.style.display = 'none';

    if(rankingView) rankingView.style.display = 'none';

    if (tab === 'my') {
        if(searchIcon) {
            searchIcon.style.opacity = '0'; 
            searchIcon.style.pointerEvents = 'none';
        }
        if(hamburgerIcon) hamburgerIcon.style.display = 'block';
    } else {
        if(searchIcon) {
            searchIcon.style.opacity = '1';
            searchIcon.style.pointerEvents = 'auto';
        }
        if(hamburgerIcon) hamburgerIcon.style.display = 'none';
    }

    if (tab === 'home') {
        homeView.style.display = 'block'; 
        document.getElementById('nav-home').classList.add('active');
    } else if (tab === 'subscribe') {
        subView.style.display = 'block';
        document.getElementById('nav-subscribe').classList.add('active');
    } else if (tab === 'my') {
        myView.style.display = 'block';
        document.getElementById('nav-my').classList.add('active');
        document.getElementById('my-token-display').textContent = currentTokens; 
    }
    
    document.getElementById('main-scroll-area').style.overflowY = 'auto'; 
    closeSidebar();
    closeProfile();
}

function goHome() {
    // 임시로 홈 탭 활성화 상태를 해제해서, 화면이 무조건 다시 그려지도록(랭킹이 닫히도록) 강제합니다.
    document.getElementById('nav-home').classList.remove('active');
    switchTab('home'); 
}

function closeChat() {
    window.location.hash = '';
}

function showGallery(charId) {
    const character = characterData.find(c => c.id === charId);
    if (!character) return;

    document.getElementById('modal-img').src = character.img;
    document.getElementById('modal-name').textContent = character.name.split(' (')[0]; 
    document.getElementById('modal-author').textContent = `@${character.author}`;
    document.getElementById('modal-date').textContent = character.uploadDate ? `${character.uploadDate} 업로드` : '방금 전 업로드';
    document.getElementById('modal-intro').textContent = character.intro; 
    
    document.getElementById('modal-genre').textContent = character.genre || '미분류';
    document.getElementById('modal-tags').innerHTML = character.tags.map(t => `<span style="color: #4a90e2; font-size: 13px; margin-right: 6px;">${t}</span>`).join('');

    const likeBtn = document.getElementById('like-btn');
    likeBtn.textContent = '🤍';
    likeBtn.style.color = '#ccc';

    document.getElementById('modal-main-layer').style.display = 'flex';
    document.getElementById('modal-comment-layer').style.display = 'none';
    
    document.getElementById('main-scroll-area').style.overflowY = 'hidden'; 
    
    currentModalCharId = charId; 
    document.getElementById('profile-modal').style.display = 'flex'; 
}

function closeProfile() {
    document.getElementById('profile-modal').style.display = 'none';
    document.getElementById('main-scroll-area').style.overflowY = 'auto'; 
}

function openCommentLayer() {
    document.getElementById('modal-main-layer').style.display = 'none';
    document.getElementById('modal-comment-layer').style.display = 'flex';
}

function closeCommentLayer() {
    document.getElementById('modal-comment-layer').style.display = 'none';
    document.getElementById('modal-main-layer').style.display = 'flex';
}

function toggleLike() {
    const btn = document.getElementById('like-btn');
    if (btn.textContent === '🤍') {
        btn.textContent = '💖';
        btn.style.color = '#ff6b81';
    } else {
        btn.textContent = '🤍';
        btn.style.color = '#ccc';
    }
}

function addComment() {
    const input = document.getElementById('new-comment');
    const text = input.value.trim();
    if (!text) return; 

    const list = document.getElementById('full-comment-list');
    
    const commentHtml = `
        <div style="display: flex; gap: 10px; margin-bottom: 18px;">
            <img src="BYU-25.png" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background: #555;">
            <div style="flex: 1;">
                <div style="font-size: 13px; font-weight: bold; color: #333;">@웹소설매니아</div>
                <div style="font-size: 13px; color: #555; margin-top: 4px; line-height: 1.4;">${text}</div>
                <div style="font-size: 11px; color: #aaa; margin-top: 6px;">방금 전</div>
            </div>
        </div>
    `;
    
    list.insertAdjacentHTML('beforeend', commentHtml);
    input.value = ''; 
    list.scrollTop = list.scrollHeight; 
}

function enterChatRoom() {
    if (!currentModalCharId) return;
    closeProfile(); 
    
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        lastScrollTop = mainContent.scrollTop; 
    }
    window.location.hash = currentModalCharId; 
    closeSidebar();
}

function startNewChat() {
    if (!currentChatId) return;
    
    if (confirm("대화 내용을 초기화하고 새 채팅을 시작하시겠습니까?")) {
        delete chatData[currentChatId]; 
        delete characterGalleries[currentChatId]; 
        const character = characterData.find(c => c.id === currentChatId);
        if (character) {
            loadChatHistory(currentChatId, character); 
        }
        closeSidebar(); 
    }
}

function toggleChatSearch() {
    const container = document.getElementById('chat-search-container');
    container.style.display = container.style.display === 'none' ? 'flex' : 'none';
}

function executeChatSearch() {
    const input = document.getElementById('chat-search-input');
    const keyword = input.value.trim();
    if (!keyword) return;

    if (!currentChatId) {
        alert('대화방에 입장한 상태에서만 검색이 가능합니다.');
        return;
    }

    const container = document.getElementById('chat-messages');
    
    const oldHighlights = container.querySelectorAll('.highlight-text');
    oldHighlights.forEach(el => {
        const parent = el.parentNode;
        parent.textContent = parent.textContent; 
    });

    const messages = container.querySelectorAll('.msg');
    let firstMatch = null;

    messages.forEach((msgDiv) => {
        const text = msgDiv.textContent;
        if (text.includes(keyword) && !msgDiv.classList.contains('system')) {
            const regex = new RegExp(`(${keyword})`, 'gi');
            msgDiv.innerHTML = text.replace(regex, `<span class="highlight-text">$1</span>`);
            if (!firstMatch) firstMatch = msgDiv; 
        }
    });

    if (firstMatch) {
        firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
        alert(`'${keyword}'(을)를 찾을 수 없습니다.`);
    }
}

function toggleUserNote() {
    const container = document.getElementById('user-note-container');
    container.style.display = container.style.display === 'none' ? 'block' : 'none';
}

function initGalleryForChar(charId) {
    if (characterGalleries[charId]) return;

    const unlockKeywords = [
        '분노', '사랑', '눈물', '행복', '스킨십', '슬픔', '고백', '미소', '절망', '질투', 
        '비밀', '포옹', '상처', '질척', '애교', '집착', '위로', '싸늘', '설렘', '후회', 
        '도발', '애절', '폭발', '미련', '설움'
    ]; 

    const images = [];
    for (let i = 1; i <= 30; i++) {
        images.push({
            id: i,
            src: `BYU-${i}.png`,
            locked: i > 5, 
            keyword: i > 5 ? unlockKeywords[i - 6] : null
        });
    }
    characterGalleries[charId] = images;
}

function openImageGallery() {
    if (!currentChatId) {
        alert('대화방에 입장한 상태에서만 이미지를 볼 수 있습니다.');
        return;
    }
    
    closeSidebar();
    
    const grid = document.getElementById('gallery-grid');
    grid.innerHTML = '';
    
    const images = characterGalleries[currentChatId];
    
    images.forEach(img => {
        const wrap = document.createElement('div');
        wrap.className = 'gallery-item';
        
        if (img.locked) {
            wrap.innerHTML = `
                <img src="${img.src}" onerror="this.src='BYU-25.png'" class="locked-img">
                <div class="lock-mask">🔒</div>
            `;
            wrap.onclick = () => alert(`[잠김] 대화 중 '${img.keyword}' 감정이나 상황을 이끌어내면 해제됩니다!`);
        } else {
            wrap.innerHTML = `<img src="${img.src}" onerror="this.src='BYU-25.png'">`;
            wrap.onclick = () => viewFullImage(img.src);
        }
        grid.appendChild(wrap);
    });

    document.getElementById('image-gallery-modal').style.display = 'flex';
}

function closeImageGallery() {
    document.getElementById('image-gallery-modal').style.display = 'none';
}

function viewFullImage(src) {
    const viewer = document.getElementById('fullscreen-image-viewer');
    const fullImg = document.getElementById('full-size-img');
    fullImg.src = src;
    viewer.style.display = 'flex';
}

function closeFullImage() {
    document.getElementById('fullscreen-image-viewer').style.display = 'none';
}

function closeSidebar() {
    const menuToggle = document.getElementById('menu-toggle');
    if (menuToggle) menuToggle.checked = false; 
}

// 💡 사이드바 및 모달창 외부 클릭 감지 스마트 로직
document.addEventListener('click', function(event) {
    const sidebar = document.getElementById('sidebar');
    const menuToggle = document.getElementById('menu-toggle');
    const hamburgerIcon = document.querySelector('.hamburger-icon');

    // 1. 모달창 어두운 배경(빈 공간)을 클릭했는지 먼저 확인
    const isModalBackgroundClick = event.target.classList.contains('profile-modal') || event.target.classList.contains('gallery-modal');

    if (isModalBackgroundClick) {
        // 모달창만 닫기
        event.target.style.display = 'none';
        if(event.target.id === 'profile-modal' || event.target.id === 'notice-modal' || event.target.id === 'terms-modal') {
            document.getElementById('main-scroll-area').style.overflowY = 'auto';
        }
        // 💡 여기서 함수를 끝내버려서 사이드바(날개)가 닫히는 걸 방지!
        return; 
    }

    // 2. 모달창 클릭이 아닐 때만 사이드바 외부 클릭 시 닫기
    if (menuToggle && sidebar && hamburgerIcon) {
        if (menuToggle.checked && 
            !sidebar.contains(event.target) && 
            !hamburgerIcon.contains(event.target) &&
            event.target !== menuToggle) {
            closeSidebar();
        }
    }
});

const scrollArea = document.getElementById('main-scroll-area');
const ptrInd = document.getElementById('ptr-indicator');
let touchStartY = 0;
let isAtTop = false; 

scrollArea.addEventListener('touchstart', (e) => {
    if (scrollArea.scrollTop <= 0) {
        isAtTop = true;
        touchStartY = e.touches[0].clientY;
    } else {
        isAtTop = false;
    }
}, {passive: true});

scrollArea.addEventListener('touchmove', (e) => {
    if (!isAtTop) return; 
    
    const touchY = e.touches[0].clientY;
    const pullDistance = touchY - touchStartY;
    
    if (pullDistance > 0 && scrollArea.scrollTop <= 0) {
        if (pullDistance > 60) {
            const activeNav = document.querySelector('.nav-item.active');
            
            if (activeNav && activeNav.id === 'nav-my') {
                ptrInd.innerHTML = '<span style="font-size: 18px;">🔄</span>';
            } else {
                ptrInd.innerHTML = '<span class="spinner"></span>새로운 작품을 불러오는 중...';
            }
            ptrInd.style.display = 'block';
        }
    } else {
        ptrInd.style.display = 'none';
    }
}, {passive: true});

scrollArea.addEventListener('touchend', (e) => {
    if (ptrInd.style.display === 'block') {
        setTimeout(() => {
            const activeNav = document.querySelector('.nav-item.active');
            if (activeNav && activeNav.id === 'nav-home') {
                buildMainFeeds(); 
            }
            ptrInd.style.display = 'none'; 
        }, 800); 
    }
    touchStartY = 0; 
    isAtTop = false;
});

let lastWheelTime = 0;
scrollArea.addEventListener('wheel', (e) => {
    const now = Date.now();
    
    if (scrollArea.scrollTop <= 0 && e.deltaY < -30) {
        if (now - lastWheelTime > 1000) {
            const activeNav = document.querySelector('.nav-item.active');
            
            if (activeNav && activeNav.id === 'nav-my') {
                ptrInd.innerHTML = '<span style="font-size: 18px;">🔄</span>';
            } else {
                ptrInd.innerHTML = '<span class="spinner"></span>새로운 작품을 불러오는 중...';
            }
            
            ptrInd.style.display = 'block';
            setTimeout(() => {
                if (activeNav && activeNav.id === 'nav-home') {
                    buildMainFeeds(); 
                }
                ptrInd.style.display = 'none';
            }, 800);
            lastWheelTime = now;
        }
    }
}, {passive: true});

function loadChatHistory(charId, character) {
    const container = document.getElementById('chat-messages');
    container.innerHTML = '';
    
    initGalleryForChar(charId); 

    if (!chatData[charId]) {
        const charNameOnly = character.name.split(' (')[0];
        
        // 💡 따옴표 추출 꼼수 버리고, 우리가 저장한 진짜 첫인사(firstMessage)를 불러옵니다!
        let firstLine = character.firstMessage;
        
        // 기존 더미 데이터들을 위한 예외 처리 (firstMessage가 없으면 intro에서 뽑음)
        if (!firstLine) {
            const match = character.intro.match(/"([^"]+)"/);
            firstLine = match ? `"${match[1]}"` : "안녕?";
        }

        chatData[charId] = [
            { type: 'system', msg: `${charNameOnly}님과의 대화가 시작되었습니다.` },
            { type: 'bot', msg: firstLine }
        ];
    }
    
    chatData[charId].forEach(chat => {
        const div = document.createElement('div');
        div.className = `msg ${chat.type}`;
        
        if (chat.type === 'system') {
            div.textContent = chat.msg;
        } else {
            div.innerHTML = marked.parse(chat.msg);
        }
        container.appendChild(div);
    });
    
    container.scrollTop = container.scrollHeight;
}

function displayContentBasedOnHash() {
    const hash = window.location.hash;

    // 🚨 구글이 준 로그인 열쇠(#access_token)면 지우지 말고 통과!
    if (hash.includes('access_token') || hash.includes('error=')) {
        return; 
    }
    const stickyAd = document.getElementById('sticky-ad');
    const globalHeader = document.querySelector('header');
    const adHeader = document.querySelector('.ad-header');
    
    const chatGallery = document.getElementById('chat-gallery');
    const hamburgerIcon = document.querySelector('.hamburger-icon');
    const searchIcon = document.getElementById('search-icon');
    const bottomNav = document.getElementById('bottom-nav');

    const homeView = document.getElementById('default-message');
    const subView = document.getElementById('subscribe-view');
    const myView = document.getElementById('my-view');

    const sidebarChatMenus = document.getElementById('sidebar-chat-menus');

    if (hash && hash !== '#') {
        const charId = hash.substring(1);
        const character = characterData.find(c => c.id === charId);
        
        if (character) {
            currentChatId = charId;
            
            homeView.style.display = 'none';
            subView.style.display = 'none';
            myView.style.display = 'none';

            const rankingView = document.getElementById('ranking-view');
            if (rankingView) rankingView.style.display = 'none';

            if (chatGallery) chatGallery.style.display = 'flex';
            if (stickyAd) stickyAd.classList.add('inline-ad');
            document.querySelector('.main-content').style.paddingBottom = '0';
            
            if (globalHeader) globalHeader.style.display = 'none';
            if (adHeader) adHeader.style.display = 'none';
            
            if (searchIcon) {
                searchIcon.style.opacity = '0'; 
                searchIcon.style.pointerEvents = 'none';
            }
            if (hamburgerIcon) hamburgerIcon.style.display = 'block';
            if (bottomNav) bottomNav.style.display = 'none'; 
            
            document.getElementById('chat-title').textContent = character.name.split(' (')[0] + ' 대화방';
            document.getElementById('token-display').textContent = `🫧 ${currentTokens} 톡`;
            if (sidebarChatMenus) sidebarChatMenus.style.display = 'block';

            if (charId === 'char-admin') {
                // 고객센터(운영진) 채팅방이면 오른쪽 버튼 영역을 통째로 숨김
                document.getElementById('chat-header-controls').style.display = 'none';
            } else {
                // 일반 캐릭터 채팅방이면 다시 보이게 함
                document.getElementById('chat-header-controls').style.display = 'flex';
            }

            loadChatHistory(charId, character);
        } else {
            goHome();
        }
    } else {
        currentChatId = null;
        if (chatGallery) chatGallery.style.display = 'none';
        if (stickyAd) stickyAd.classList.remove('inline-ad');
        
        const mainContent = document.querySelector('.main-content');
        if (mainContent) mainContent.style.paddingBottom = '50px';
        
        if (globalHeader) globalHeader.style.display = 'flex'; 
        if (adHeader) adHeader.style.display = 'flex';
        if (bottomNav) bottomNav.style.display = 'flex'; 

        const activeNav = document.querySelector('.nav-item.active');
        
        if (activeNav.id === 'nav-my') {
            if (searchIcon) { searchIcon.style.opacity = '0'; searchIcon.style.pointerEvents = 'none'; }
            if (hamburgerIcon) hamburgerIcon.style.display = 'block';
        } else {
            if (searchIcon) { searchIcon.style.opacity = '1'; searchIcon.style.pointerEvents = 'auto'; }
            if (hamburgerIcon) hamburgerIcon.style.display = 'none';
        }

        if(activeNav.id === 'nav-subscribe') {
            subView.style.display = 'block';
        } else if(activeNav.id === 'nav-my') {
            myView.style.display = 'block';
        } else {
            homeView.style.display = 'block';
        }
        
        document.getElementById('main-scroll-area').style.overflowY = 'auto'; 
        
        if (sidebarChatMenus) sidebarChatMenus.style.display = 'none';
        
        const chatSearchContainer = document.getElementById('chat-search-container');
        if (chatSearchContainer) chatSearchContainer.style.display = 'none';

        setTimeout(() => {
            if (mainContent && activeNav.id === 'nav-home') {
                mainContent.scrollTop = lastScrollTop;
            }
        }, 50);
    }
}
function handleChatInput(event) {
    // 만약 누른 키가 'Enter'인데, 'Shift'키는 안 누른 상태라면?
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault(); // 기본 기능인 '줄바꿈'을 멈춰라!
        sendMessage(); // 대신 메시지 전송 함수를 실행해라!
    }
}
function sendMessage() {
    if (!currentChatId) return;

    const inputElement = document.getElementById('chat-input');
    const container = document.getElementById('chat-messages');
    const text = inputElement.value.trim();

    if (!text) return;

    // 💡 고객센터(운영자) 채널일 경우 기존 로직 유지
    if (currentChatId === 'char-admin') {
        chatData[currentChatId].push({ type: 'user', msg: text });
        const userMsgDiv = document.createElement('div');
        userMsgDiv.className = 'msg user';
        userMsgDiv.innerHTML = marked.parse(text);
        container.appendChild(userMsgDiv);

        inputElement.value = '';
        container.scrollTop = container.scrollHeight;

        setTimeout(() => {
            const botReply = `소중한 의견 감사합니다. 관리자가 확인 후 순차적으로 답변을 드릴 예정입니다. 조금만 기다려주세요! 🎧`;
            chatData[currentChatId].push({ type: 'bot', msg: botReply });
            
            const botMsgDiv = document.createElement('div');
            botMsgDiv.className = 'msg bot';
            botMsgDiv.innerHTML = marked.parse(botReply);
            container.appendChild(botMsgDiv);
            container.scrollTop = container.scrollHeight;
        }, 800);
        
        return;
    }

    if (currentTokens <= 0) {
        alert('보유한 톡이 부족합니다. 충전소를 이용해주세요.');
        return;
    }

    // 톡 차감 및 화면 반영
    currentTokens--;
    document.getElementById('token-display').textContent = `🫧 ${currentTokens} 톡`;
    document.getElementById('my-token-display').textContent = currentTokens; 

    // 내가 보낸 말 화면에 띄우기
    chatData[currentChatId].push({ type: 'user', msg: text });
    const userMsgDiv = document.createElement('div');
    userMsgDiv.className = 'msg user';
    userMsgDiv.innerHTML = marked.parse(text);
    container.appendChild(userMsgDiv);

    inputElement.value = '';
    inputElement.style.height = '38px'; // 👈 전송 후 1줄(38px)로 깔끔하게 원상복구
    container.scrollTop = container.scrollHeight;

    // 💬 [핵심 업그레이드] 운영자 방이 아닌 모든 캐릭터 방은 진짜 파이썬 서버와 통신합니다!
    // 캐릭터 데이터를 찾아서 이름 동적으로 가져오기
    const character = characterData.find(c => c.id === currentChatId);
    const charName = character ? character.name.split(' (')[0] : "캐릭터";

    // "...님이 생각 중" 말풍선 생성
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'msg bot';
    loadingDiv.id = 'gemini-loading-msg';
    loadingDiv.innerHTML = `⏳ ${charName}님이 생각 중입니다...`;
    container.appendChild(loadingDiv);
    container.scrollTop = container.scrollHeight;

// 💡 에러 해결: 변수 선언을 fetch 바깥으로 빼냈습니다!
    const isAdultChar = currentChatId.includes('adult') || (character && character.genre === '성인 (19+)');

    // 🚀 [주소 변경] 로컬(127.0.0.1) 대신 Render에 배포된 진짜 내 서버 주소로 전송합니다!
    fetch('https://hey-blooming-chat.onrender.com/api/chat', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
            // 💡 trim()으로 앞뒤 공백을 자르고, toLowerCase()로 대소문자 꼬임 현상을 원천 차단합니다!
            char_id: currentChatId.trim().toLowerCase(), 
            message: text,
            is_adult: isAdultChar
        })
    })
    .then(res => res.json())
    .then(data => {
        // 임시 생각 중 문구 제거
        const loadingEl = document.getElementById('gemini-loading-msg');
        if (loadingEl) loadingEl.remove();

        // 파이썬 서버에서 돌려받은 진짜 제미나이의 캐릭터 답변을 화면에 출력
        const botReply = data.reply;
        chatData[currentChatId].push({ type: 'bot', msg: botReply });
        
        const botMsgDiv = document.createElement('div');
        botMsgDiv.className = 'msg bot';
        botMsgDiv.innerHTML = marked.parse(botReply);
        container.appendChild(botMsgDiv);
        container.scrollTop = container.scrollHeight;
    })
    .catch(err => {
        console.error(err);
        const loadingEl = document.getElementById('gemini-loading-msg');
        if (loadingEl) loadingEl.remove();
        
        alert('파이썬 서버와 연결에 실패했습니다. server.py가 켜져 있는지 확인해 주세요!');
    });
}

let currentCreateStep = 1;
const maxCreateStep = 3;

function openCreateModal() {
    document.getElementById('create-modal').style.display = 'flex';
    currentCreateStep = 1;
    updateCreateUI();
}

function closeCreateModal() {
    document.getElementById('create-modal').style.display = 'none';
}

function updateCreateUI() {
    for (let i = 1; i <= maxCreateStep; i++) {
        const stepDiv = document.getElementById(`create-step-${i}`);
        if (stepDiv) {
            stepDiv.style.display = (i === currentCreateStep) ? 'block' : 'none';
        }
    }

    document.getElementById('create-step-indicator').textContent = `(${currentCreateStep}/${maxCreateStep})`;

    const prevBtn = document.getElementById('create-prev-btn');
    const nextBtn = document.getElementById('create-next-btn');

    if (currentCreateStep === 1) {
        prevBtn.style.display = 'none';
    } else {
        prevBtn.style.display = 'block';
    }

    if (currentCreateStep === maxCreateStep) {
        nextBtn.textContent = '캐릭터 생성 완료';
        nextBtn.style.background = '#ff6b81'; 
    } else {
        nextBtn.textContent = '다음';
        nextBtn.style.background = '#4a90e2';
    }
}

async function nextCreateStep() {
    if (currentCreateStep < maxCreateStep) {
        currentCreateStep++;
        updateCreateUI();
    } else {
        // [DB 연동 파트] 3단계 완료 시 데이터 긁어모으기
        const charNameInput = document.querySelectorAll('#create-step-1 input[type="text"]')[0];
        const charIntroInput = document.querySelectorAll('#create-step-1 input[type="text"]')[1];
        
        const charName = charNameInput.value.trim() || '이름없는 캐릭터';
        const charIntro = charIntroInput.value.trim() || '소개글이 없습니다.';
        const corePrompt = document.getElementById('core-prompt').value.trim() || '기본 프롬프트 설정';
        const firstMessage = document.getElementById('first-message-input').value.trim() || '안녕?';
        const genre = document.querySelector('#create-step-3 select').value || '기타/자유';
        // 👇 아까 추가한 공개/비공개 라디오 버튼 값을 가져오는 코드 추가 👇
        const isPublic = document.querySelector('input[name="is-public"]:checked').value === 'public';
        const myName = document.getElementById('sidebar-name').textContent.replace(' 님', '');
        
        // 겹치지 않게 고유 ID 부여
        const newCharId = 'char-' + Date.now(); 

        const btn = document.getElementById('create-next-btn');
        btn.textContent = 'DB에 저장 중...';
        btn.disabled = true;

        // 1. 수파베이스 DB의 'characters' 테이블에 전송
        const { data, error } = await supabaseClient
            .from('characters')
            .insert([
                { char_id: newCharId, name: charName, core_prompt: corePrompt, first_message: firstMessage }
            ]);

        if (error) {
            console.error(error);
            alert('❌ 캐릭터 생성 실패: ' + error.message);
        } else {
            alert('🎉 새 캐릭터가 DB에 완벽하게 저장되었습니다!');
            
            // 2. 화면에 즉시 띄우기 위해 프론트엔드 배열에 가짜 카드 데이터 밀어넣기
            const newCharObj = { 
                id: newCharId, 
                name: charName, 
                genre: genre, 
                author: myName, 
                intro: charIntro, 
                firstMessage: firstMessage, // 👈 이거 한 줄 추가!!! (입력받은 첫인사 저장)
                img: 'BYU-25.png', 
                tags: currentTags.length > 0 ? currentTags.map(t => '#' + t) : ['#신규캐릭터'], 
                uploadDate: '방금 전', 
                likes: 0, 
                chats: 0, 
                isSurging: true 
            };
            
            // 전체 데이터 배열 맨 앞에 방금 만든 캐릭터 끼워넣기
            characterData.unshift(newCharObj); 
            
            // 화면 피드 싹 다 새로고침해서 다시 그리기!
            buildMainFeeds();

            // 👇 MY 탭 리스트 맨 앞에 방금 만든 캐릭터 카드 꽂아넣기 로직 추가 👇
            const myCharList = document.getElementById('my-character-list');
            if (myCharList) {
                const publicBadge = isPublic ? 
                    `<span style="position: absolute; top: 8px; left: 8px; background: #4a90e2; color: #fff; font-size: 10px; padding: 3px 6px; border-radius: 4px; font-weight: bold;">공개중</span>` : 
                    `<span style="position: absolute; top: 8px; left: 8px; background: #ee5253; color: #fff; font-size: 10px; padding: 3px 6px; border-radius: 4px; font-weight: bold;">비공개</span>`;
                
                const newCardHTML = `
                    <div style="background: #222; border-radius: 12px; overflow: hidden; cursor: pointer; display: flex; flex-direction: column; box-shadow: 0 4px 8px rgba(0,0,0,0.05);" onclick="showGallery('${newCharId}')">
                        <div style="width: 100%; aspect-ratio: 1/1; background: #333; position: relative;">
                            <img src="BYU-25.png" onerror="this.src='BYU-25.png'" style="width: 100%; height: 100%; object-fit: cover;">
                            ${publicBadge}
                        </div>
                        <div style="padding: 12px;">
                            <div style="font-weight: bold; font-size: 14px; color: #fff; margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${charName}</div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-size: 11px; color: #aaa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">💬 대화 0</span>
                                <span style="font-size: 11px; color: #ff6b81;">❤️ 0</span>
                            </div>
                        </div>
                    </div>
                `;
                // 리스트의 맨 앞에 새 카드 삽입!
                myCharList.insertAdjacentHTML('afterbegin', newCardHTML);
            }
            
            closeCreateModal();
            
            // 홈 화면으로 강제 이동해서 방금 만든 작품 보게 만들기
            switchTab('home');
            document.getElementById('main-scroll-area').scrollTo({ top: 0, behavior: 'smooth' });
        }

        btn.textContent = '다음';
        btn.disabled = false;
    }
}

function prevCreateStep() {
    if (currentCreateStep > 1) {
        currentCreateStep--;
        updateCreateUI();
    }
}

function handleCorePromptInput(textarea) {
    const countDisplay = document.getElementById('core-prompt-count');
    if (countDisplay) {
        countDisplay.textContent = textarea.value.length.toLocaleString();
    }

    textarea.style.height = 'auto';
    const newHeight = textarea.scrollHeight;
    
    if (newHeight > 500) {
        textarea.style.height = '500px';
        textarea.style.overflowY = 'auto';
    } else {
        textarea.style.height = newHeight + 'px';
        textarea.style.overflowY = 'hidden';
    }
}

let uploadedImagesCount = 0;
const maxImages = 30;

function addCharacterImage() {
    if (uploadedImagesCount >= maxImages) {
        alert('이미지는 최대 30장까지만 추가할 수 있습니다.');
        return;
    }
    
    const grid = document.getElementById('img-upload-grid');
    const uploadBtn = document.querySelector('.img-upload-btn');
    
    const imgItem = document.createElement('div');
    imgItem.className = 'img-uploaded-item';
    imgItem.style.backgroundImage = `url('BYU-${(Math.floor(Math.random() * 25)) + 1}.png')`; 
    
    const removeBtn = document.createElement('div');
    removeBtn.className = 'img-remove-btn';
    removeBtn.textContent = '×';
    removeBtn.onclick = function() {
        grid.removeChild(imgItem);
        uploadedImagesCount--;
        document.getElementById('img-upload-count').textContent = uploadedImagesCount;
    };
    
    imgItem.appendChild(removeBtn);
    grid.insertBefore(imgItem, uploadBtn);
    
    uploadedImagesCount++;
    document.getElementById('img-upload-count').textContent = uploadedImagesCount;
}

function updateRehearsalFirstMessage(textarea) {
    const countDisplay = document.getElementById('first-msg-count');
    if (countDisplay) {
        countDisplay.textContent = textarea.value.length.toLocaleString();
    }
    
    const firstMsgDiv = document.getElementById('rehearsal-first-msg');
    const text = textarea.value.trim();

    if (text) {
        firstMsgDiv.style.display = 'block';
        firstMsgDiv.innerHTML = marked.parse(text);
    } else {
        firstMsgDiv.style.display = 'none';
    }
}

function sendRehearsalMessage() {
    const input = document.getElementById('rehearsal-input');
    const text = input.value.trim();
    if (!text) return;

    const container = document.getElementById('rehearsal-messages');

    const userMsg = document.createElement('div');
    userMsg.className = 'msg user';
    userMsg.innerHTML = marked.parse(text);
    container.appendChild(userMsg);

    input.value = '';
    container.scrollTop = container.scrollHeight;

    setTimeout(() => {
        const botMsg = document.createElement('div');
        botMsg.className = 'msg bot';
        const botText = `[리허설 봇] 입력하신 코어 프롬프트와 세계관 설정을 바탕으로 답변을 생성합니다.\n\n* **작성중인 코어 내용 기반 테스트 완료**`;
        botMsg.innerHTML = marked.parse(botText);
        container.appendChild(botMsg);
        container.scrollTop = container.scrollHeight;
    }, 800);
}

let currentTags = [];

function handleTagInput(e) {
    if (e.key === 'Enter' || e.code === 'Space' || e.key === ' ') {
        e.preventDefault(); 
        const inputElem = document.getElementById('tag-input');
        const val = inputElem.value.trim().replace(/^#/, ''); 

        if (val && !currentTags.includes(val)) {
            currentTags.push(val);
            renderTags();
        }
        inputElem.value = ''; 
    }
}

function renderTags() {
    const container = document.getElementById('tag-input-wrapper');
    const inputElem = document.getElementById('tag-input');
    
    const existingBadges = container.querySelectorAll('.tag-badge');
    existingBadges.forEach(badge => badge.remove());

    currentTags.forEach(tag => {
        const badge = document.createElement('span');
        badge.className = 'tag-badge';
        badge.innerHTML = `#${tag} <span class="tag-remove" onclick="removeTag('${tag}')">×</span>`;
        container.insertBefore(badge, inputElem);
    });
}

function removeTag(tagToRemove) {
    currentTags = currentTags.filter(tag => tag !== tagToRemove);
    renderTags();
}

function openEditProfileModal() {
    // closeSidebar(); 
    
    const currentName = document.getElementById('my-view-name').textContent.replace(' 님', '');
    const currentIntro = document.getElementById('my-view-intro').textContent.trim();
    const currentPic = document.getElementById('my-view-pic').src;
    
    document.getElementById('edit-profile-name').value = currentName;
    document.getElementById('edit-profile-intro').value = currentIntro;
    document.getElementById('edit-profile-pic-preview').src = currentPic;
    
    document.getElementById('edit-profile-modal').style.display = 'flex';
}

function closeEditProfileModal() {
    document.getElementById('edit-profile-modal').style.display = 'none';
}

// ⚙️ 내 프로필 사진 변경 버튼을 눌렀을 때 진짜 갤러리 창 띄우기
function changeProfilePic() {
    // 1. 화면에 보이지 않는 임시 '파일 선택 창(input)'을 코드로 뚝딱 만듦
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*'; // 이미지 파일만 선택 가능하게 제한

    // 2. 유저가 갤러리에서 사진을 딱 고르고 '확인'을 누르는 순간 실행되는 이벤트
    fileInput.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // 미리보기 이미지 자리에 "업로드 중..." 표시하기 위해 임시 스피너나 텍스트 띄우기
        const previewImg = document.getElementById('edit-profile-pic-preview');
        previewImg.style.opacity = '0.5';

        // 3. 아까 만든 업로드 함수를 실행해서 Supabase 창고에 넣고 진짜 URL 받아오기
        const uploadedUrl = await uploadImageToStorage(file, 'avatars');

        if (uploadedUrl) {
            // 4. 업로드가 성공하면 모달창 안의 미리보기 사진을 진짜 내 사진 주소로 갈아끼움!
            previewImg.src = uploadedUrl;
        }
        previewImg.style.opacity = '1';
    };

    // 3. 강제로 갤러리 팝업창 열기 트리거 조작!
    fileInput.click();
}

function saveProfile() {
    const newName = document.getElementById('edit-profile-name').value.trim() || '이름없음';
    const newIntro = document.getElementById('edit-profile-intro').value.trim() || '소개글이 없습니다.';
    const newPicSrc = document.getElementById('edit-profile-pic-preview').src;

    document.getElementById('sidebar-name').textContent = newName + ' 님';
    document.getElementById('sidebar-pic').src = newPicSrc;
    
    document.getElementById('my-view-name').textContent = newName + ' 님';
    document.getElementById('my-view-intro').textContent = newIntro;
    document.getElementById('my-view-pic').src = newPicSrc;

    closeEditProfileModal();
}

function openStoreModal() {
    // closeSidebar();
    
    document.getElementById('store-current-tokens').textContent = currentTokens;
    document.getElementById('store-modal').style.display = 'flex';
}

function closeStoreModal() {
    document.getElementById('store-modal').style.display = 'none';
}

function buyTokens(amount, price) {
    const formattedPrice = price.toLocaleString();
    
    if (confirm(`결제 테스트: ${formattedPrice}원을 결제하고 ${amount} 톡을 충전하시겠습니까?`)) {
        currentTokens += amount;
        
        document.getElementById('store-current-tokens').textContent = currentTokens;
        document.getElementById('my-token-display').textContent = currentTokens;
        
        const chatTokenDisplay = document.getElementById('token-display');
        if (chatTokenDisplay) {
            chatTokenDisplay.textContent = `🫧 ${currentTokens} 톡`;
        }
        
        alert(`결제가 완료되었습니다! 현재 보유 톡: ${currentTokens} 톡 🎉`);
    }
}

function openLedgerModal() {
    // closeSidebar();
    
    const mockRevenueTokens = 42000; 
    const mockRevenueAds = 15000;    
    const mockExpenseApi = 38000;    
    const mockExpenseServer = 8000;  

    const totalRevenue = mockRevenueTokens + mockRevenueAds;
    const totalExpense = mockExpenseApi + mockExpenseServer;
    const netProfit = totalRevenue - totalExpense;
    
    let marginPercent = 0;
    if (totalExpense > 0) {
        marginPercent = (netProfit / totalExpense) * 100;
    }
    
    document.getElementById('val-revenue-tokens').textContent = `+ ₩ ${mockRevenueTokens.toLocaleString()}`;
    document.getElementById('val-revenue-ads').textContent = `+ ₩ ${mockRevenueAds.toLocaleString()}`;
    document.getElementById('val-expense-api').textContent = `- ₩ ${mockExpenseApi.toLocaleString()}`;
    document.getElementById('val-expense-server').textContent = `- ₩ ${mockExpenseServer.toLocaleString()}`;
    
    document.getElementById('ledger-total-revenue').textContent = `₩ ${totalRevenue.toLocaleString()}`;
    document.getElementById('ledger-total-expense').textContent = `₩ ${totalExpense.toLocaleString()}`;
    
    const percentText = marginPercent >= 0 ? `+${marginPercent.toFixed(1)}%` : `${marginPercent.toFixed(1)}%`;
    document.getElementById('ledger-margin-percent').textContent = percentText;
    
    const barWidth = Math.min(Math.max(marginPercent, 0), 100); 
    document.getElementById('ledger-progress-bar').style.width = `${barWidth}%`;

    if (marginPercent < 0) {
        document.getElementById('ledger-margin-percent').style.color = '#ff6b81';
    } else {
        document.getElementById('ledger-margin-percent').style.color = '#111';
    }

    document.getElementById('ledger-modal').style.display = 'flex';
}

function closeLedgerModal() {
    document.getElementById('ledger-modal').style.display = 'none';
}

function openTermsModal() {
    // closeSidebar();
    document.getElementById('terms-modal').style.display = 'flex';
}

function closeTermsModal() {
    document.getElementById('terms-modal').style.display = 'none';
}

function openNoticeModal() {
    // closeSidebar();
    document.getElementById('notice-modal').style.display = 'flex';
}

function closeNoticeModal() {
    document.getElementById('notice-modal').style.display = 'none';
}

// 💡 공지사항(커뮤니티) 댓글창 제어 함수 추가
function openNoticeCommentLayer() {
    document.getElementById('notice-main-layer').style.display = 'none';
    document.getElementById('notice-comment-layer').style.display = 'flex';
}

function closeNoticeCommentLayer() {
    document.getElementById('notice-comment-layer').style.display = 'none';
    document.getElementById('notice-main-layer').style.display = 'flex';
}

function addNoticeComment() {
    const input = document.getElementById('new-notice-comment');
    const text = input.value.trim();
    if (!text) return; 

    const list = document.getElementById('notice-comment-list');
    
    const commentHtml = `
        <div style="display: flex; gap: 10px; margin-bottom: 18px;">
            <img src="BYU-25.png" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background: #555;">
            <div style="flex: 1;">
                <div style="font-size: 13px; font-weight: bold; color: #333;">@웹소설매니아</div>
                <div style="font-size: 13px; color: #555; margin-top: 4px; line-height: 1.4;">${text}</div>
                <div style="font-size: 11px; color: #aaa; margin-top: 6px;">방금 전</div>
            </div>
        </div>
    `;
    
    list.insertAdjacentHTML('beforeend', commentHtml);
    input.value = ''; 
    list.scrollTop = list.scrollHeight; 
}

function votePoll(element, percent) {
    if (element.classList.contains('voted')) return;
    
    const parentPoll = element.closest('.community-poll');
    const allItems = parentPoll.querySelectorAll('.poll-item');
    
    allItems.forEach(item => {
        item.classList.add('voted');
        item.style.cursor = 'default';
        item.style.border = '1px solid #eee';
    });

    element.style.border = '1px solid #4a90e2';
    
    const fillBar = element.querySelector('.poll-fill');
    const percentText = element.querySelector('.poll-percent');
    
    fillBar.style.width = `${percent}%`;
    percentText.textContent = `${percent}%`;

    allItems.forEach(item => {
        if (item !== element) {
            const originalClickAttr = item.getAttribute('onclick');
            const match = originalClickAttr.match(/,\s*(\d+)\)/);
            if (match && match[1]) {
                const otherPercent = parseInt(match[1], 10);
                const otherFill = item.querySelector('.poll-fill');
                const otherText = item.querySelector('.poll-percent');
                
                otherFill.style.background = '#f1f3f5'; 
                otherFill.style.width = `${otherPercent}%`;
                otherText.style.color = '#888';
                otherText.textContent = `${otherPercent}%`;
            }
        }
    });
}

function toggleTermsCard(headerElement) {
    const card = headerElement.parentElement;
    const allCards = document.querySelectorAll('.terms-card');
    
    allCards.forEach(c => {
        if (c !== card) {
            c.classList.remove('active');
        }
    });

    card.classList.toggle('active');
}

function startAdminChat() {
    closeCSModal(); 
    closeSidebar(); 
    window.location.hash = 'char-admin';
}

let isAdultVerified = false;

const adultCharacterData = [
    { id: 'char-adult-1', name: '[성인] 지독한 집착 공작님 (20)', genre: '로맨스판타지', author: '매운맛작가', intro: '"도망칠 수 있을 거라 생각했나?" 수위 높은 독점욕과 위험한 텐션으로 가득 찬 치명적인 성인 전용 로맨스 판타지 소설.', img: 'BYU-9.png', tags: ['#고수위', '#집착남', '#치명멜로'], uploadDate: '2026. 07. 02. 12:00' },
    { id: 'char-adult-2', name: '[성인] 위험한 위험한 사내 계약 (19)', genre: '현대로맨스', author: '블랙초코', intro: '"업무 외 시간에는 내 요구에 무조건 따르는 겁니다." 아슬아슬한 선을 넘나드는 오피스 계약 연애 수위극.', img: 'BYU-15.png', tags: ['#사내연애', '#어른의연애', '#계약관계'], uploadDate: '2026. 07. 02. 14:30' }
];

function tryAccessAdultContent() {
    if (isAdultVerified) {
        alert('이미 성인 인증이 완료된 계정입니다. 메인 피드 하단에서 성인작 리스트를 확인하세요!');
        return;
    }
    document.getElementById('adult-auth-modal').style.display = 'flex';
}

function closeAdultAuthModal() {
    document.getElementById('adult-auth-modal').style.display = 'none';
}

let isAdultVisible = true; 

function completeAdultAuth() {
    isAdultVerified = true;
    isAdultVisible = true; 
    closeAdultAuthModal();
    
    const btn = document.getElementById('adult-toggle-btn');
    if (btn) {
        btn.textContent = '🔞';
        btn.style.borderColor = '#ddd';
    }
    
    const adultBtnText = document.getElementById('adult-genre-text');
    if(adultBtnText) {
        adultBtnText.textContent = "성인 카테고리 (인증됨) ✅";
        document.querySelector('.adult-genre-item').style.border = "1px solid #ff6b81";
    }

    characterData.push(...adultCharacterData);
    
    buildMainFeeds();
    
    alert('성인 인증이 완료되었습니다! 신작 소설 피드에 성인 전용 작품들이 활성화되었습니다. 🔞');
}

function toggleAdultContent() {
    if (!isAdultVerified) {
        if (confirm("성인 인증이 필요한 기능입니다. 인증을 진행하시겠습니까?")) {
            document.getElementById('adult-auth-modal').style.display = 'flex';
        }
        return;
    }

    const btn = document.getElementById('adult-toggle-btn');
    if (isAdultVisible) {
        isAdultVisible = false;
        btn.textContent = '💚';
        btn.style.borderColor = '#2ecc71';
    } else {
        isAdultVisible = true;
        btn.textContent = '🔞';
        btn.style.borderColor = '#ddd';
    }
    buildMainFeeds(); 
}

function openCSModal() {
    // closeSidebar();
    document.getElementById('cs-modal').style.display = 'flex';
}

function closeCSModal() {
    document.getElementById('cs-modal').style.display = 'none';
}

function openAdRewardModal() {
    const modal = document.getElementById('ad-reward-modal');
    const text = document.getElementById('ad-reward-text');
    const spinner = document.getElementById('ad-loading-spinner');
    
    modal.style.display = 'flex';
    spinner.style.display = 'inline-block';
    text.textContent = '광고를 시청하는 중입니다...';

    setTimeout(() => {
        spinner.style.display = 'none';
        text.textContent = '광고 시청 완료! 🫧 3톡이 지급되었습니다.';
        
        currentTokens += 3;
        document.getElementById('my-token-display').textContent = currentTokens;
        document.getElementById('store-current-tokens').textContent = currentTokens;
        
        const chatTokenDisplay = document.getElementById('token-display');
        if (chatTokenDisplay) chatTokenDisplay.textContent = `🫧 ${currentTokens} 톡`;

        setTimeout(() => {
            modal.style.display = 'none';
        }, 1500);
    }, 2500);
}
function openRankingView(genre) {
    // 1. 기존 메인 탭들 숨기기
    document.getElementById('default-message').style.display = 'none';
    document.getElementById('subscribe-view').style.display = 'none';
    document.getElementById('my-view').style.display = 'none';
    
    // 2. 랭킹 뷰 보여주기 및 제목 변경
    const rankingView = document.getElementById('ranking-view');
    rankingView.style.display = 'block';
    document.getElementById('ranking-genre-title').textContent = genre + " 랭킹";
    
    // 3. 랭킹 카드 1~100위 생성
    const rankingGrid = document.getElementById('ranking-grid');
    rankingGrid.innerHTML = ''; // 들어올 때마다 그리드 초기화
    
    for (let i = 1; i <= 100; i++) {
        const card = document.createElement('div');
        // 기존 갤러리 카드들과 똑같은 다크테마 스타일 적용
        card.style.cssText = "background: #222; border-radius: 12px; overflow: hidden; cursor: pointer; display: flex; flex-direction: column; box-shadow: 0 4px 8px rgba(0,0,0,0.05);";
        card.onclick = () => showGallery('char-1'); // 클릭 시 임시로 첫 번째 캐릭터 갤러리 띄우기
        
        card.innerHTML = `
            <div style="width: 100%; aspect-ratio: 1/1; background: #333; position: relative;">
                <img src="BYU-${(i % 25) + 1}.png" onerror="this.src='BYU-25.png'" style="width: 100%; height: 100%; object-fit: cover;">
                <span style="position: absolute; top: 8px; left: 8px; background: rgba(0,0,0,0.7); color: #fff; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: bold; border: 1px solid #4a90e2;">
                    ${i}위
                </span>
            </div>
            <div style="padding: 12px;">
                <div style="font-weight: bold; font-size: 14px; color: #fff; margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${genre} 베스트 ${i}</div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 11px; color: #aaa;">@무명작가</span>
                    <span style="font-size: 11px; color: #ff6b81;">❤️ ${Math.floor(10000 / i).toLocaleString()}</span>
                </div>
            </div>
        `;
        rankingGrid.appendChild(card);
    }
    
    // 4. 화면 최상단으로 스크롤 올리기
    document.getElementById('main-scroll-area').scrollTo({ top: 0, behavior: 'auto' });
}
// 성인 카테고리 박스 클릭 시 실행되는 함수
function checkAdultAndOpenRanking(genre) {
    if (!isAdultVerified) {
        // 인증되지 않은 유저(미성년자 등)가 누르면 성인 인증 모달창 띄우기
        document.getElementById('adult-auth-modal').style.display = 'flex';
    } else {
        // 이미 성인 인증이 된 유저면 정상적으로 랭킹뷰 열어주기
        openRankingView(genre);
    }
}
document.addEventListener('DOMContentLoaded', async () => {
    // 1. 화면을 그리기 전에, 수파베이스 DB에 저장된 내 캐릭터들을 먼저 싹 긁어옵니다.
    const { data, error } = await supabaseClient.from('characters').select('*');
    
    if (!error && data && data.length > 0) {
        // 2. 긁어온 캐릭터들을 화면에 띄울 배열(characterData) 맨 앞에 합쳐줍니다.
        data.forEach(dbChar => {
            // 더미 데이터와 겹치지 않게 확인 후 추가
            if (!characterData.find(c => c.id === dbChar.char_id)) {
                characterData.unshift({
                    id: dbChar.char_id,
                    name: dbChar.name,
                    genre: '유저 창작', 
                    author: document.getElementById('sidebar-name').textContent.replace(' 님', '') || '웹소설매니아', 
                    intro: '내가 만든 커스텀 캐릭터입니다.', // DB에 소개글 칸이 없어서 임시 텍스트로 대체
                    firstMessage: dbChar.first_message,
                    img: 'BYU-25.png', // 임시 프사
                    tags: ['#커스텀'],
                    uploadDate: '최근',
                    likes: 0,
                    chats: 0,
                    isSurging: false
                });
            }
        });
    }
    
    // 3. DB 캐릭터 장전이 끝났으니, 이제 피드 화면을 그리고 채팅방을 연결합니다!
    buildMainFeeds(); 
    displayContentBasedOnHash();
});
// 톡 이용내역 팝업 열기
function openTokenHistoryModal() {
    document.getElementById('token-history-modal').style.display = 'flex';
}

// 톡 이용내역 팝업 닫기
function closeTokenHistoryModal() {
    document.getElementById('token-history-modal').style.display = 'none';
}
// 채팅창 입력 시 높이 자동 조절 함수 (최대 10줄)
function autoResizeTextarea(obj) {
    // 💡 'auto'로 풀지 않고 기본 1줄 높이인 '38px'로 초기화하여 58px로 튀는 현상 완벽 방지!
    obj.style.height = '38px'; 
    
    if (obj.scrollHeight <= 200) {
        // 내용물이 38px보다 커질 때만 늘어나도록 Math.max 사용
        obj.style.height = Math.max(38, obj.scrollHeight + 2) + 'px'; 
        obj.style.overflowY = 'hidden';
    } else {
        obj.style.height = '200px';
        obj.style.overflowY = 'auto';
    }
}
// 🔑 Supabase 로그인 처리 함수
async function handleSupabaseLogin() {
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value.trim();

    if (!email || !password) {
        alert('이메일과 비밀번호를 모두 입력해 주세요!');
        return;
    }

    // Supabase Auth 로그인 시도
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        alert('❌ 로그인 실패: ' + error.message);
    } else {
        alert('🎉 로그인 성공! RLS 보안 권한이 활성화되었습니다.');
        
        // 로그인 모달창 숨기기
        document.getElementById('login-auth-modal').style.display = 'none';
        
        // 로그인한 이메일 아이디를 기반으로 닉네임 자동 세팅 (돌려막기 확인용)
        const userEmail = data.user.email;
        const nickname = userEmail.split('@')[0]; // 이메일에서 @ 앞부분만 추출
        
        document.getElementById('sidebar-name').textContent = nickname + ' 님';
        document.getElementById('my-view-name').textContent = nickname + ' 님';
        
        // 로그인 성공 후 DB에서 데이터 다시 읽어오기 위해 새로고침 효과
        location.reload(); 
    }
}

// 🌐 구글 로그인 연동 함수 추가
async function handleGoogleLogin() {
    try {
        const { data, error } = await supabaseClient.auth.signInWithOAuth({
            provider: 'google',
            options: {
                // 접속한 환경(로컬이든 버셀이든)에 맞춰서 자동으로 주소를 잡아줍니다.
                redirectTo: window.location.origin 
            }
        });
        if (error) throw error;
    } catch (e) {
        console.error("❌ 구글 로그인 에러:", e.message);
        alert("구글 로그인에 실패했습니다: " + e.message);
    }
}

// 🚪 로그아웃 버튼 연동 (기존 로그아웃 알림창 뜨던 부분 고도화)
async function handleSupabaseLogout() {
    const { error } = await supabaseClient.auth.signOut();
    if (!error) {
        alert('로그아웃 되었습니다. 다시 로그인창이 활성화됩니다.');
        location.reload(); // 새로고침하면 다시 로그인 모달이 뜸
    }
}

// 🔄 페이지가 처음 켜졌을 때 세션 자동 체크 및 먹통 방지 안전장치
document.addEventListener('DOMContentLoaded', async () => {
    
    // 🚨 네이버, 카카오톡 등 인앱 브라우저 차단 안내 로직 (아까 추가한 부분)
    const userAgent = navigator.userAgent.toLowerCase();
    const isInAppBrowser = userAgent.match(/kakaotalk|naver|instagram|fbav/i);

    if (isInAppBrowser) {
        alert("🚨 현재 접속하신 앱(네이버/카카오 등) 내부에서는 구글 보안 정책상 로그인이 차단됩니다.\n\n화면 우측 상단/하단의 [ ⋮ ] 또는 [ ≡ ] 버튼을 눌러 '다른 브라우저(크롬/사파리)에서 열기'를 선택해 주세요!");
    }

    try {
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        
        if (error || !session) {
            // 세션에 문제가 있거나 없으면 무조건 로그인 모달 켜기
            document.getElementById('login-auth-modal').style.display = 'flex';
            return;
        }
        
        // 로그인 성공 상태일 때
        document.getElementById('login-auth-modal').style.display = 'none';
        
        const userEmail = session.user.email;
        const nickname = userEmail.split('@')[0];
        document.getElementById('sidebar-name').textContent = nickname + ' 님';
        document.getElementById('my-view-name').textContent = nickname + ' 님';

        // 👇 로그인 성공 후, 주소창에 지저분하게 남은 엄청 긴 구글 토큰 찌꺼기를 안 보이게 싹 치워줍니다!
        if (window.location.hash.includes('access_token')) {
            window.history.replaceState(null, '', window.location.pathname);
        }
        
    } catch (e) {
        console.error("세션 체크 중 오류 발생, 강제 초기화합니다.", e);
        document.getElementById('login-auth-modal').style.display = 'flex';
    }
});

// 💡 [응급 처치용 꿀팁 기능] 개발자 도구 콘솔창을 켜지 않고도 
// 화면 먹통 시 탈출할 수 있도록 웹 브라우저 로컬 스토리지를 리셋하는 함수를 전역에 등록합니다.
window.forceLogout = async function() {
    await supabaseClient.auth.signOut();
    localStorage.clear();
    sessionStorage.clear();
    alert("모든 브라우저 세션이 초기화되었습니다! 다시 로그인해 주세요.");
    location.reload();
}
// 📷 갤러리에서 선택한 이미지 파일을 Supabase Storage에 업로드하고 URL을 받아오는 함수
async function uploadImageToStorage(file, bucket = 'avatars') {
    try {
        if (!file) return null;

        // 🚨 [런칭용 방어벽] 파일 크기가 5MB(5 * 1024 * 1024 바이트)를 넘으면 서버로 보내지도 않고 차단!
        const maxSize = 5 * 1024 * 1024; 
        if (file.size > maxSize) {
            alert("프로필 사진은 5MB 이하의 이미지 파일만 업로드할 수 있습니다! ❌");
            return null;
    }

        // 파일 이름이 겹치지 않도록 고유한 고유 ID 생성 (예: 1712345678900_myphoto.png)
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        const filePath = `${fileName}`;

        // 1. Supabase Storage 창고에 파일 업로드하기
        const { data, error } = await supabaseClient.storage
            .from(bucket)
            .upload(filePath, file);

        if (error) {
            throw error;
        }

        // 2. 업로드된 파일의 'Public URL (인터넷 주소)' 자동으로 가져오기
        const { data: { publicUrl } } = supabaseClient.storage
            .from(bucket)
            .getPublicUrl(filePath);

        console.log("📸 이미지 업로드 성공! 생성된 주소:", publicUrl);
        return publicUrl; // 이 주소를 나중에 DB의 avatar_url이나 캐릭터 img 칸에 넣으면 됨!

    } catch (e) {
        console.error("❌ 이미지 업로드 중 에러 발생:", e);
        alert("이미지 업로드에 실패했습니다: " + e.message);
        return null;
    }
}
window.addEventListener('hashchange', displayContentBasedOnHash);