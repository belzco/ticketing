// 게임 상태 관리
const gameState = {
    teenCount: 0,
    adultCount: 1,
    difficulty: 75,
    saleStartTime: null,
    currentTime: new Date(),
    loginAttempts: 0,
    maxLoginAttempts: 3,
    captchaCode: '',
    waitingPosition: 0,
    gameStartTime: null,
    gameTimeLimit: 60,
    gameTimeRemaining: 0,
    seats: [],
    soldSeats: [],
    selectedSeats: [],
    sellingSeats: [],
    zoom: 1,
    pan: { x: 0, y: 0 },
    isDragging: false,
    dragStart: { x: 0, y: 0 },
    timers: {
        clock: null,
        countdown: null,
        game: null,
        payment: null,
        selling: null
    },
    paymentStep: 1,
    paymentTimeRemaining: 300,
    authCode: '',
    authCodeSent: false,
    kickedSeats: []
};

const SEAT_PRICES = {
    VIP: 150000,
    R: 130000,
    S: 100000,
    A: 70000
};

// 초기화
function init() {
    updateSetupSummary();
    startClock();
    setupEventListeners();
    calculateSaleTime();
}

// 실시간 시계
function startClock() {
    function updateClock() {
        gameState.currentTime = new Date();
        const timeString = formatTime(gameState.currentTime);
        document.getElementById('currentTime').textContent = timeString;
        
        if (gameState.saleStartTime) {
            updateCountdown();
        }
    }
    
    updateClock();
    gameState.timers.clock = setInterval(updateClock, 1000);
}

function formatTime(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}.${month}.${day} ${hours}:${minutes}:${seconds}`;
}

function formatTimeOnly(date) {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

// 판매 시작 시간 계산
function calculateSaleTime() {
    const now = new Date();
    const saleTime = new Date(now);
    
    // 다음 정각으로 설정 (현재 분의 다음 분 00초)
    saleTime.setMinutes(now.getMinutes() + 1);
    saleTime.setSeconds(0);
    saleTime.setMilliseconds(0);
    
    gameState.saleStartTime = saleTime;
    document.getElementById('saleTime').textContent = formatTimeOnly(saleTime);
}

function updateCountdown() {
    const now = gameState.currentTime;
    const diff = gameState.saleStartTime - now;
    
    if (diff <= 0) {
        document.getElementById('timeUntilSale').textContent = '00:00';
        document.getElementById('startBtn').disabled = false;
        document.getElementById('startBtnText').textContent = '예매 시작';
    } else {
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        document.getElementById('timeUntilSale').textContent = 
            `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
}

// 설정 화면
function adjustCount(type, delta) {
    const input = document.getElementById(type + 'Count');
    let value = parseInt(input.value) + delta;
    value = Math.max(0, Math.min(4, value));
    input.value = value;
    gameState[type + 'Count'] = value;
    updateSetupSummary();
}

function selectDifficulty(rate) {
    gameState.difficulty = rate;
    document.querySelectorAll('.difficulty-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.rate) === rate);
    });
    updateSetupSummary();
}

function updateSetupSummary() {
    // 인원수 체크
    const totalCount = gameState.teenCount + gameState.adultCount;
    
    // 시간 계산
    const baseTime = 90;
    const difficultyMultiplier = gameState.difficulty / 75;
    const countMultiplier = Math.max(1, totalCount / 2);
    gameState.gameTimeLimit = Math.round(baseTime / (difficultyMultiplier * countMultiplier));
    gameState.gameTimeLimit = Math.max(20, Math.min(120, gameState.gameTimeLimit));
}

function goToLogin() {
    if (gameState.teenCount + gameState.adultCount === 0) {
        showError('최소 1명 이상 선택해주세요!');
        return;
    }
    
    document.getElementById('setupScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    
    startLoginPhase();
}

// 로그인 화면
function startLoginPhase() {
    gameState.loginAttempts = 0;
    updateLoginClock();
    
    const loginClockInterval = setInterval(() => {
        updateLoginClock();
    }, 100);
    
    gameState.timers.countdown = loginClockInterval;
}

function updateLoginClock() {
    const now = new Date();
    const saleTime = gameState.saleStartTime;
    const diff = saleTime - now;
    
    document.getElementById('loginClock').textContent = formatTimeOnly(now);
    
    if (diff <= 0) {
        document.getElementById('loginClock').classList.add('ready');
        document.getElementById('readyMessage').textContent = '지금 클릭하세요!';
        document.getElementById('loginBtn').disabled = false;
        document.getElementById('loginBtnText').textContent = '로그인';
    } else if (diff < 5000) {
        document.getElementById('readyMessage').textContent = `${Math.ceil(diff / 1000)}초 후 시작!`;
    }
}

function setupEventListeners() {
    document.getElementById('loginBtn').addEventListener('click', attemptLogin);
    document.getElementById('agreeAll').addEventListener('change', toggleAllAgreements);
}

function attemptLogin() {
    const now = new Date();
    const saleTime = gameState.saleStartTime;
    const diff = saleTime - now;
    const clickTime = Math.abs(diff);
    
    gameState.loginAttempts++;
    
    // 서버 오류 시뮬레이션 (30% 확률)
    if (Math.random() < 0.3 && gameState.loginAttempts < gameState.maxLoginAttempts) {
        showLoginError();
        return;
    }
    
    // 보안문자 단계
    if (!gameState.captchaCode) {
        showCaptcha();
        return;
    }
    
    // 보안문자 확인
    const userInput = document.getElementById('captchaInput').value.toUpperCase();
    if (userInput !== gameState.captchaCode) {
        showLoginMessage('보안문자가 일치하지 않습니다.', 'error');
        gameState.captchaCode = '';
        document.getElementById('captchaInput').value = '';
        showCaptcha();
        return;
    }
    
    // 클릭 타이밍에 따른 대기 순서 결정
    let position;
    if (clickTime < 100) {
        position = Math.floor(Math.random() * 50) + 1;
    } else if (clickTime < 300) {
        position = Math.floor(Math.random() * 100) + 50;
    } else if (clickTime < 500) {
        position = Math.floor(Math.random() * 200) + 150;
    } else if (clickTime < 1000) {
        position = Math.floor(Math.random() * 300) + 350;
    } else {
        position = Math.floor(Math.random() * 500) + 650;
    }
    
    gameState.waitingPosition = position;
    
    clearInterval(gameState.timers.countdown);
    
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('waitingScreen').classList.add('active');
    
    startWaitingPhase();
}

function showLoginError() {
    const errors = [
        '서버 오류가 발생했습니다. 다시 시도해주세요.',
        '일시적인 오류입니다. 잠시 후 다시 시도해주세요.',
        '접속자가 많아 지연되고 있습니다. 다시 시도해주세요.'
    ];
    
    const errorMsg = errors[Math.floor(Math.random() * errors.length)];
    showLoginMessage(errorMsg, 'error');
    
    setTimeout(() => {
        document.getElementById('loginMessage').innerHTML = '';
        document.getElementById('loginBtn').disabled = false;
    }, 2000);
}

function showCaptcha() {
    const captcha = generateCaptcha();
    gameState.captchaCode = captcha;
    
    document.getElementById('captchaSection').style.display = 'block';
    document.getElementById('captchaImage').textContent = captcha;
    document.getElementById('captchaInput').value = '';
    document.getElementById('captchaInput').focus();
    
    document.getElementById('loginBtnText').textContent = '확인';
}

function generateCaptcha() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function showLoginMessage(message, type) {
    const msgDiv = document.getElementById('loginMessage');
    msgDiv.textContent = message;
    msgDiv.className = `login-message ${type}`;
}

// 대기 화면
function startWaitingPhase() {
    let position = gameState.waitingPosition;
    document.getElementById('queueNumber').textContent = position;
    
    const interval = setInterval(() => {
        const decrease = Math.floor(Math.random() * 10) + 5;
        position = Math.max(0, position - decrease);
        
        document.getElementById('queueNumber').textContent = position;
        
        const progress = ((gameState.waitingPosition - position) / gameState.waitingPosition) * 100;
        document.getElementById('waitingProgress').style.width = progress + '%';
        
        if (position === 0) {
            clearInterval(interval);
            setTimeout(() => {
                startGame();
            }, 500);
        }
    }, 150);
}

// 게임 시작
function startGame() {
    initializeSeats();
    applyInitialSoldSeats();
    
    gameState.gameTimeRemaining = gameState.gameTimeLimit;
    gameState.selectedSeats = [];
    gameState.kickedSeats = [];
    
    document.getElementById('waitingScreen').classList.remove('active');
    document.getElementById('gameScreen').classList.add('active');
    
    renderSeats();
    updateMinimap();
    updateSelectedList();
    
    startGameTimer();
    startRandomSelling();
    setupSeatViewport();
}

function initializeSeats() {
    gameState.seats = [];
    gameState.soldSeats = [];
    
    const sections = [
        { type: 'VIP', blocks: 8, rows: 6, seatsPerRow: 12 },
        { type: 'R', blocks: 12, rows: 6, seatsPerRow: 14 },
        { type: 'S', blocks: 16, rows: 6, seatsPerRow: 16 },
        { type: 'A', blocks: 20, rows: 6, seatsPerRow: 18 }
    ];
    
    sections.forEach(section => {
        for (let block = 1; block <= section.blocks; block++) {
            for (let row = 1; row <= section.rows; row++) {
                for (let seat = 1; seat <= section.seatsPerRow; seat++) {
                    gameState.seats.push({
                        id: `${section.type}-${block}-${row}-${seat}`,
                        type: section.type,
                        block: block,
                        row: row,
                        seat: seat,
                        price: SEAT_PRICES[section.type]
                    });
                }
            }
        }
    });
}

function applyInitialSoldSeats() {
    const waitingRatio = Math.min(gameState.waitingPosition / 1000, 0.85);
    const baseSoldRatio = 0.05;
    const waitingSoldRatio = waitingRatio * 0.65;
    const totalSoldRatio = baseSoldRatio + waitingSoldRatio;
    
    const soldCount = Math.floor(gameState.seats.length * totalSoldRatio);
    
    const shuffled = [...gameState.seats].sort(() => Math.random() - 0.5);
    for (let i = 0; i < soldCount; i++) {
        gameState.soldSeats.push(shuffled[i].id);
    }
}

function renderSeats() {
    const canvas = document.getElementById('seatCanvas');
    canvas.innerHTML = '';
    
    const sections = ['VIP', 'R', 'S', 'A'];
    
    sections.forEach(sectionType => {
        const sectionDiv = document.createElement('div');
        sectionDiv.className = 'seat-section';
        sectionDiv.style.marginBottom = '40px';
        
        const header = document.createElement('h3');
        header.textContent = `${sectionType}석`;
        header.style.marginBottom = '15px';
        header.style.color = '#333';
        sectionDiv.appendChild(header);
        
        const sectionSeats = gameState.seats.filter(s => s.type === sectionType);
        const blocks = [...new Set(sectionSeats.map(s => s.block))];
        
        const grid = document.createElement('div');
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = `repeat(${Math.min(blocks.length, 8)}, 1fr)`;
        grid.style.gap = '10px';
        
        blocks.forEach(blockNum => {
            const blockDiv = document.createElement('div');
            blockDiv.style.background = 'white';
            blockDiv.style.border = '1px solid #ddd';
            blockDiv.style.borderRadius = '6px';
            blockDiv.style.padding = '8px';
            
            const blockHeader = document.createElement('div');
            blockHeader.textContent = `${blockNum}구역`;
            blockHeader.style.textAlign = 'center';
            blockHeader.style.fontWeight = '600';
            blockHeader.style.fontSize = '0.85em';
            blockHeader.style.marginBottom = '6px';
            blockHeader.style.color = '#666';
            blockDiv.appendChild(blockHeader);
            
            const blockSeats = sectionSeats.filter(s => s.block === blockNum);
            const seatGrid = document.createElement('div');
            seatGrid.style.display = 'grid';
            seatGrid.style.gridTemplateColumns = 'repeat(6, 1fr)';
            seatGrid.style.gap = '3px';
            
            blockSeats.slice(0, 36).forEach(seat => {
                const seatEl = document.createElement('div');
                seatEl.style.aspectRatio = '1';
                seatEl.style.borderRadius = '3px';
                seatEl.style.fontSize = '0.7em';
                seatEl.style.display = 'flex';
                seatEl.style.alignItems = 'center';
                seatEl.style.justifyContent = 'center';
                seatEl.style.cursor = 'pointer';
                seatEl.style.fontWeight = '600';
                seatEl.style.transition = 'all 0.2s';
                
                const isSelected = gameState.selectedSeats.some(s => s.id === seat.id);
                const isSold = gameState.soldSeats.includes(seat.id);
                const isSelling = gameState.sellingSeats.includes(seat.id);
                
                if (isSold) {
                    seatEl.style.background = '#ccc';
                    seatEl.style.cursor = 'not-allowed';
                    seatEl.textContent = '✕';
                } else if (isSelected) {
                    seatEl.style.background = '#c1121f';
                    seatEl.style.color = 'white';
                    seatEl.textContent = seat.seat;
                } else if (isSelling) {
                    seatEl.style.background = '#ffcccc';
                    seatEl.style.animation = 'pulse 0.5s';
                    seatEl.textContent = seat.seat;
                } else {
                    const colors = { VIP: '#ffd700', R: '#ff6b9d', S: '#4ecdc4', A: '#95e1d3' };
                    seatEl.style.background = colors[seat.type];
                    seatEl.style.color = seat.type === 'A' || seat.type === 'VIP' ? '#333' : 'white';
                    seatEl.textContent = seat.seat;
                    
                    seatEl.addEventListener('click', () => handleSeatClick(seat));
                    seatEl.addEventListener('mouseenter', () => {
                        if (!isSold && !isSelected) {
                            seatEl.style.transform = 'scale(1.1)';
                            seatEl.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
                        }
                    });
                    seatEl.addEventListener('mouseleave', () => {
                        seatEl.style.transform = 'scale(1)';
                        seatEl.style.boxShadow = 'none';
                    });
                }
                
                seatGrid.appendChild(seatEl);
            });
            
            blockDiv.appendChild(seatGrid);
            grid.appendChild(blockDiv);
        });
        
        sectionDiv.appendChild(grid);
        canvas.appendChild(sectionDiv);
    });
}

function handleSeatClick(seat) {
    const index = gameState.selectedSeats.findIndex(s => s.id === seat.id);
    
    if (index >= 0) {
        gameState.selectedSeats.splice(index, 1);
    } else {
        const totalNeeded = gameState.teenCount + gameState.adultCount;
        if (gameState.selectedSeats.length < totalNeeded) {
            gameState.selectedSeats.push(seat);
        } else {
            return;
        }
    }
    
    renderSeats();
    updateMinimap();
    updateSelectedList();
    updateNextButton();
}

function updateSelectedList() {
    const list = document.getElementById('selectedList');
    const countEl = document.getElementById('selectedCount');
    const requiredEl = document.getElementById('requiredCount');
    const totalEl = document.getElementById('totalAmount');
    
    const totalNeeded = gameState.teenCount + gameState.adultCount;
    countEl.textContent = gameState.selectedSeats.length;
    requiredEl.textContent = totalNeeded;
    
    list.innerHTML = '';
    
    if (gameState.selectedSeats.length === 0) {
        list.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">좌석을 선택해주세요</p>';
        totalEl.textContent = '0원';
        return;
    }
    
    let total = 0;
    gameState.selectedSeats.forEach(seat => {
        const item = document.createElement('div');
        item.className = 'selected-item';
        
        const info = document.createElement('div');
        info.className = 'selected-item-info';
        
        const name = document.createElement('div');
        name.className = 'selected-item-name';
        name.textContent = `${seat.type}석 ${seat.block}구역 ${seat.row}열 ${seat.seat}번`;
        
        const price = document.createElement('div');
        price.className = 'selected-item-price';
        price.textContent = seat.price.toLocaleString() + '원';
        
        info.appendChild(name);
        info.appendChild(price);
        
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-btn';
        removeBtn.textContent = '×';
        removeBtn.onclick = () => handleSeatClick(seat);
        
        item.appendChild(info);
        item.appendChild(removeBtn);
        list.appendChild(item);
        
        total += seat.price;
    });
    
    totalEl.textContent = total.toLocaleString() + '원';
}

function updateNextButton() {
    const totalNeeded = gameState.teenCount + gameState.adultCount;
    document.getElementById('nextBtn').disabled = gameState.selectedSeats.length !== totalNeeded;
}

function updateMinimap() {
    const minimap = document.getElementById('minimap');
    minimap.innerHTML = '';
    
    gameState.seats.slice(0, 500).forEach(seat => {
        const dot = document.createElement('div');
        dot.className = 'minimap-dot';
        
        const isSelected = gameState.selectedSeats.some(s => s.id === seat.id);
        const isSold = gameState.soldSeats.includes(seat.id);
        
        if (isSelected) {
            dot.classList.add('selected');
        } else if (isSold) {
            dot.classList.add('sold');
        } else {
            dot.classList.add(seat.type.toLowerCase());
        }
        
        minimap.appendChild(dot);
    });
}

function startGameTimer() {
    updateGameTimer();
    
    gameState.timers.game = setInterval(() => {
        gameState.gameTimeRemaining--;
        updateGameTimer();
        
        if (gameState.gameTimeRemaining <= 0) {
            clearInterval(gameState.timers.game);
            soldOutAll();
        }
    }, 1000);
}

function updateGameTimer() {
    const minutes = Math.floor(gameState.gameTimeRemaining / 60);
    const seconds = gameState.gameTimeRemaining % 60;
    const timerEl = document.getElementById('gameTimer');
    timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    if (gameState.gameTimeRemaining <= 10) {
        timerEl.classList.add('warning');
    }
    
    const progress = (gameState.gameTimeRemaining / gameState.gameTimeLimit) * 100;
    document.getElementById('timerProgressBar').style.width = progress + '%';
}

function startRandomSelling() {
    gameState.timers.selling = setInterval(() => {
        if (gameState.gameTimeRemaining <= 0) {
            clearInterval(gameState.timers.selling);
            return;
        }
        
        const available = gameState.seats.filter(s => 
            !gameState.soldSeats.includes(s.id) &&
            !gameState.selectedSeats.some(sel => sel.id === s.id) &&
            !gameState.sellingSeats.includes(s.id)
        );
        
        if (available.length === 0) return;
        
        const timeRatio = 1 - (gameState.gameTimeRemaining / gameState.gameTimeLimit);
        const difficultyFactor = gameState.difficulty / 75;
        const sellCount = Math.ceil((5 + timeRatio * 25) * difficultyFactor);
        
        const shuffled = available.sort(() => Math.random() - 0.5);
        const toSell = shuffled.slice(0, sellCount);
        
        toSell.forEach(seat => {
            gameState.sellingSeats.push(seat.id);
        });
        
        renderSeats();
        updateMinimap();
        
        setTimeout(() => {
            toSell.forEach(seat => {
                gameState.soldSeats.push(seat.id);
                gameState.sellingSeats = gameState.sellingSeats.filter(id => id !== seat.id);
            });
            renderSeats();
            updateMinimap();
        }, 400);
    }, 800);
}

function soldOutAll() {
    const remaining = gameState.seats.filter(s => 
        !gameState.soldSeats.includes(s.id) &&
        !gameState.selectedSeats.some(sel => sel.id === s.id)
    );
    
    let delay = 0;
    const batchSize = 50;
    
    for (let i = 0; i < remaining.length; i += batchSize) {
        const batch = remaining.slice(i, i + batchSize);
        
        setTimeout(() => {
            batch.forEach(s => gameState.soldSeats.push(s.id));
            renderSeats();
            updateMinimap();
        }, delay);
        
        delay += 100;
    }
    
    setTimeout(() => {
        endGame(false, 'soldout');
    }, delay + 1000);
}

function setupSeatViewport() {
    const viewport = document.getElementById('seatViewport');
    
    viewport.addEventListener('wheel', (e) => {
        e.preventDefault();
        gameState.zoom = Math.max(0.5, Math.min(2, gameState.zoom + (e.deltaY > 0 ? -0.1 : 0.1)));
        updateZoom();
    });
    
    viewport.addEventListener('mousedown', (e) => {
        gameState.isDragging = true;
        gameState.dragStart = { x: e.clientX - gameState.pan.x, y: e.clientY - gameState.pan.y };
    });
    
    viewport.addEventListener('mousemove', (e) => {
        if (!gameState.isDragging) return;
        gameState.pan = { x: e.clientX - gameState.dragStart.x, y: e.clientY - gameState.dragStart.y };
        updateZoom();
    });
    
    viewport.addEventListener('mouseup', () => gameState.isDragging = false);
    viewport.addEventListener('mouseleave', () => gameState.isDragging = false);
}

function zoomIn() {
    gameState.zoom = Math.min(2, gameState.zoom + 0.2);
    updateZoom();
}

function zoomOut() {
    gameState.zoom = Math.max(0.5, gameState.zoom - 0.2);
    updateZoom();
}

function resetZoom() {
    gameState.zoom = 1;
    gameState.pan = { x: 0, y: 0 };
    updateZoom();
}

function updateZoom() {
    const canvas = document.getElementById('seatCanvas');
    canvas.style.transform = `scale(${gameState.zoom}) translate(${gameState.pan.x / gameState.zoom}px, ${gameState.pan.y / gameState.zoom}px)`;
    document.getElementById('zoomPercent').textContent = Math.round(gameState.zoom * 100) + '%';
}

// 결제 화면
function goToPayment() {
    clearInterval(gameState.timers.game);
    clearInterval(gameState.timers.selling);
    
    document.getElementById('gameScreen').classList.remove('active');
    document.getElementById('paymentScreen').classList.add('active');
    
    gameState.paymentStep = 1;
    gameState.paymentTimeRemaining = 300;
    
    startPaymentTimer();
    startPaymentKicks();
}

function startPaymentTimer() {
    updatePaymentTimer();
    
    gameState.timers.payment = setInterval(() => {
        gameState.paymentTimeRemaining--;
        updatePaymentTimer();
        
        if (gameState.paymentTimeRemaining <= 0) {
            endGame(false, 'timeout');
        }
    }, 1000);
}

function updatePaymentTimer() {
    const minutes = Math.floor(gameState.paymentTimeRemaining / 60);
    const seconds = gameState.paymentTimeRemaining % 60;
    document.getElementById('paymentTimer').textContent = 
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function startPaymentKicks() {
    setInterval(() => {
        if (gameState.selectedSeats.length === 0 || gameState.paymentTimeRemaining <= 0) return;
        
        const timeRatio = 1 - (gameState.paymentTimeRemaining / 300);
        const kickChance = 0.15 + (gameState.difficulty / 100) * 0.3 + timeRatio * 0.25;
        
        if (Math.random() < kickChance) {
            const vipSeats = gameState.selectedSeats.filter(s => s.type === 'VIP');
            const toKick = vipSeats.length > 0 && Math.random() < 0.7 
                ? vipSeats[0] 
                : gameState.selectedSeats[0];
            
            if (toKick && !gameState.kickedSeats.includes(toKick.id)) {
                kickSeat(toKick);
            }
        }
    }, 3000);
}

function kickSeat(seat) {
    gameState.kickedSeats.push(seat.id);
    gameState.selectedSeats = gameState.selectedSeats.filter(s => s.id !== seat.id);
    
    showError(`${seat.type}석 ${seat.block}구역 ${seat.row}열 ${seat.seat}번이 다른 사람에게 선점되었습니다!`);
    
    if (gameState.selectedSeats.length === 0) {
        setTimeout(() => endGame(false, 'allkicked'), 1000);
    }
}

function toggleAllAgreements() {
    const checked = document.getElementById('agreeAll').checked;
    document.querySelectorAll('.agree-item').forEach(item => item.checked = checked);
}

function nextPaymentStep(step) {
    if (step === 2) {
        const required = document.querySelectorAll('.agree-item[data-required="true"]');
        const allChecked = Array.from(required).every(item => item.checked);
        
        if (!allChecked) {
            showError('필수 약관에 동의해주세요.');
            return;
        }
    }
    
    if (step === 3) {
        updatePaymentSummary();
    }
    
    document.querySelectorAll('.payment-step').forEach(s => s.classList.remove('active'));
    document.getElementById(`step${step}`).classList.add('active');
    
    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.querySelector(`[data-step="${step}"]`).classList.add('active');
    
    gameState.paymentStep = step;
}

function updatePaymentSummary() {
    const list = document.getElementById('paymentSeatsList');
    list.innerHTML = '<h4 style="margin-bottom: 10px;">선택 좌석</h4>';
    
    gameState.selectedSeats.forEach(seat => {
        const item = document.createElement('div');
        item.style.padding = '8px';
        item.style.marginBottom = '5px';
        item.style.background = '#f8f9fa';
        item.style.borderRadius = '4px';
        item.textContent = `${seat.type}석 ${seat.block}구역 ${seat.row}열 ${seat.seat}번`;
        list.appendChild(item);
    });
    
    const total = gameState.selectedSeats.reduce((sum, s) => sum + s.price, 0);
    document.getElementById('finalAmount').textContent = total.toLocaleString() + '원';
}

function requestAuthCode() {
    gameState.authCode = String(Math.floor(Math.random() * 900000) + 100000);
    gameState.authCodeSent = true;
    
    const msgBox = document.getElementById('authMessage');
    msgBox.textContent = `인증번호: ${gameState.authCode} (테스트용)`;
    msgBox.className = 'auth-message-box success';
}

function verifyAndPay() {
    const input = document.getElementById('authCode').value;
    
    if (!gameState.authCodeSent) {
        showError('인증번호를 먼저 받아주세요.');
        return;
    }
    
    if (input !== gameState.authCode) {
        showError('인증번호가 일치하지 않습니다.');
        return;
    }
    
    nextPaymentStep(4);
    
    setTimeout(() => {
        endGame(true, 'success');
    }, 2000);
}

function endGame(success, reason) {
    clearInterval(gameState.timers.game);
    clearInterval(gameState.timers.payment);
    clearInterval(gameState.timers.selling);
    
    document.getElementById('gameScreen').classList.remove('active');
    document.getElementById('paymentScreen').classList.remove('active');
    document.getElementById('resultScreen').classList.add('active');
    
    const icon = document.getElementById('resultIcon');
    const title = document.getElementById('resultTitle');
    const message = document.getElementById('resultMessage');
    const details = document.getElementById('resultDetails');
    
    if (success) {
        icon.className = 'result-icon success';
        title.textContent = '예매 성공!';
        message.textContent = '티켓 예매가 완료되었습니다.';
        
        const timeTaken = gameState.gameTimeLimit - gameState.gameTimeRemaining;
        const total = gameState.selectedSeats.reduce((sum, s) => sum + s.price, 0);
        
        details.innerHTML = `
            <div class="result-detail-item">
                <span>대기 순서</span>
                <span>${gameState.waitingPosition}번</span>
            </div>
            <div class="result-detail-item">
                <span>소요 시간</span>
                <span>${timeTaken}초</span>
            </div>
            <div class="result-detail-item">
                <span>선택 좌석</span>
                <span>${gameState.selectedSeats.length}석</span>
            </div>
            <div class="result-detail-item">
                <span>튕긴 좌석</span>
                <span>${gameState.kickedSeats.length}석</span>
            </div>
            <div class="result-detail-item">
                <span>결제 금액</span>
                <span>${total.toLocaleString()}원</span>
            </div>
        `;
    } else {
        icon.className = 'result-icon failure';
        
        if (reason === 'soldout') {
            title.textContent = '전석 매진';
            message.textContent = '시간이 초과되어 모든 좌석이 매진되었습니다.';
        } else if (reason === 'timeout') {
            title.textContent = '시간 초과';
            message.textContent = '결제 시간이 초과되었습니다.';
        } else if (reason === 'allkicked') {
            title.textContent = '좌석 선점 실패';
            message.textContent = '선택한 모든 좌석이 다른 사람에게 선점되었습니다.';
        }
        
        details.innerHTML = `
            <div class="result-detail-item">
                <span>대기 순서</span>
                <span>${gameState.waitingPosition}번</span>
            </div>
            <div class="result-detail-item">
                <span>난이도</span>
                <span>${gameState.difficulty}%</span>
            </div>
            <div class="result-detail-item">
                <span>튕긴 좌석</span>
                <span>${gameState.kickedSeats.length}석</span>
            </div>
        `;
    }
}

function resetGame() {
    Object.values(gameState.timers).forEach(timer => clearInterval(timer));
    
    document.getElementById('resultScreen').classList.remove('active');
    document.getElementById('setupScreen').classList.add('active');
    
    gameState.selectedSeats = [];
    gameState.soldSeats = [];
    gameState.kickedSeats = [];
    gameState.loginAttempts = 0;
    gameState.captchaCode = '';
    gameState.zoom = 1;
    gameState.pan = { x: 0, y: 0 };
    
    calculateSaleTime();
}

function showError(message) {
    const modal = document.getElementById('errorModal');
    document.getElementById('errorMessage').textContent = message;
    modal.classList.add('active');
}

function closeErrorModal() {
    document.getElementById('errorModal').classList.remove('active');
}

// 초기화 실행
init();
