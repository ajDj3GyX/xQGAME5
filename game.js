const ABLY_API_KEY = 'nc5NGw.wSmsXg:SMs5pD5aJ4hGMvNZnd7pJp2lYS2X1iCmWm_yeLx_pkk';

// --- Game Constants and State ---
const BOARD_COLS = 9;
const BOARD_ROWS = 10;
const GameState = {
    ably: null,
    channel: null,
    room: null,
    playerColor: null,
    isMyTurn: false,
    gameActive: false,
    selectedPiece: null, // { x, y, piece }
    board: [],
    moveHistory: [],
};

// --- Initial Piece Layout Configuration ---
const initialLayout = {
    0: { 0: 'r_chariot', 1: 'r_horse', 2: 'r_elephant', 3: 'r_advisor', 4: 'r_general', 5: 'r_advisor', 6: 'r_elephant', 7: 'r_horse', 8: 'r_chariot' },
    2: { 1: 'r_cannon', 7: 'r_cannon' },
    3: { 0: 'r_soldier', 2: 'r_soldier', 4: 'r_soldier', 6: 'r_soldier', 8: 'r_soldier' },
    6: { 0: 'b_soldier', 2: 'b_soldier', 4: 'b_soldier', 6: 'b_soldier', 8: 'b_soldier' },
    7: { 1: 'b_cannon', 7: 'b_cannon' },
    9: { 0: 'b_chariot', 1: 'b_horse', 2: 'b_elephant', 3: 'b_advisor', 4: 'b_general', 5: 'b_advisor', 6: 'b_elephant', 7: 'b_horse', 8: 'b_chariot' },
};
const pieceData = {
    r_general:  { text: '帅', type: 'general',  color: 'red' },
    r_advisor:  { text: '仕', type: 'advisor',  color: 'red' },
    r_elephant: { text: '相', type: 'elephant', color: 'red' },
    r_horse:    { text: '傌', type: 'horse',    color: 'red' },
    r_chariot:  { text: '俥', type: 'chariot',  color: 'red' },
    r_cannon:   { text: '炮', type: 'cannon',   color: 'red' },
    r_soldier:  { text: '兵', type: 'soldier',  color: 'red' },
    b_general:  { text: '将', type: 'general',  color: 'black' },
    b_advisor:  { text: '士', type: 'advisor',  color: 'black' },
    b_elephant: { text: '象', type: 'elephant', color: 'black' },
    b_horse:    { text: '馬', type: 'horse',    color: 'black' },
    b_chariot:  { text: '車', type: 'chariot',  color: 'black' },
    b_cannon:   { text: '砲', type: 'cannon',   color: 'black' },
    b_soldier:  { text: '卒', type: 'soldier',  color: 'black' },
};

// --- UI Module ---
const UI = {
    elements: {
        chessboard: document.getElementById('chessboard'),
        roomCode: document.getElementById('roomCode'),
        playerColor: document.getElementById('playerColor'),
        gameStatus: document.getElementById('gameStatus'),
        undoBtn: document.getElementById('undoBtn'),
        surrenderBtn: document.getElementById('surrenderBtn'),
        modal: document.getElementById('modal'),
        modalContent: document.getElementById('modal-content'),
    },

    renderBoard() {
        this.elements.chessboard.innerHTML = ''; // Clear board
        for (let y = 0; y < BOARD_ROWS; y++) {
            for (let x = 0; x < BOARD_COLS; x++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.x = x;
                cell.dataset.y = y;
                cell.addEventListener('click', () => GameController.handleCellClick(x, y));
                this.elements.chessboard.appendChild(cell);

                const pieceId = GameState.board[y][x];
                if (pieceId) {
                    const pData = pieceData[pieceId];
                    const pieceEl = document.createElement('div');
                    pieceEl.className = `piece ${pData.color}`;
                    pieceEl.textContent = pData.text;
                    if (GameState.isMyTurn && pData.color === GameState.playerColor) {
                        pieceEl.classList.add('can-move');
                    }
                    cell.appendChild(pieceEl);
                }
            }
        }
        if (GameState.selectedPiece) {
            this.highlightSelected(GameState.selectedPiece.x, GameState.selectedPiece.y);
            this.showValidMoves(GameState.selectedPiece.x, GameState.selectedPiece.y);
        }
    },

    updateStatus(message, type) {
        this.elements.gameStatus.textContent = message;
        const typeClasses = {
            'wait': 'bg-blue-100 text-blue-800',
            'play': 'bg-yellow-100 text-yellow-800 animate-pulse',
            'win': 'bg-green-100 text-green-800',
            'lose': 'bg-red-100 text-red-800',
            'info': 'bg-gray-100 text-gray-800',
        };
        this.elements.gameStatus.className = `p-3 rounded-lg font-medium text-center transition-all duration-300 w-full sm:w-auto ${typeClasses[type] || typeClasses['info']}`;
    },

    updatePlayerInfo() {
        this.elements.roomCode.textContent = GameState.room;
        const colorEl = this.elements.playerColor;
        if (GameState.playerColor === 'red') {
            colorEl.innerHTML = '<i class="fas fa-sun mr-1"></i>红方';
            colorEl.className += ' bg-red-500';
        } else {
            colorEl.innerHTML = '<i class="fas fa-moon mr-1"></i>黑方';
            colorEl.className += ' bg-gray-800';
        }
    },
    
    updateButtonStates() {
        this.elements.undoBtn.disabled = !GameState.isMyTurn || GameState.moveHistory.length === 0;
        this.elements.surrenderBtn.disabled = !GameState.gameActive;
    },
    
    highlightSelected(x, y) {
        const cell = this.elements.chessboard.querySelector(`.cell[data-x='${x}'][data-y='${y}']`);
        if (cell && cell.firstChild) {
            cell.firstChild.classList.add('selected');
        }
    },

    showValidMoves(fromX, fromY) {
        for (let y = 0; y < BOARD_ROWS; y++) {
            for (let x = 0; x < BOARD_COLS; x++) {
                if (Rules.isValidMove(fromX, fromY, x, y)) {
                    const indicator = document.createElement('div');
                    indicator.className = 'move-indicator';
                    const cell = this.elements.chessboard.querySelector(`.cell[data-x='${x}'][data-y='${y}']`);
                    cell.appendChild(indicator);
                }
            }
        }
    },
    
    showModal(content) {
        this.elements.modalContent.innerHTML = content;
        this.elements.modal.classList.add('visible');
    },

    hideModal() {
        this.elements.modal.classList.remove('visible');
    },
};

// --- Rules Module ---
const Rules = {
    isValidMove(fromX, fromY, toX, toY) {
        const pieceId = GameState.board[fromY][fromX];
        if (!pieceId) return false;

        const piece = pieceData[pieceId];
        const targetPieceId = GameState.board[toY][toX];
        const targetPiece = targetPieceId ? pieceData[targetPieceId] : null;

        // Cannot capture own piece
        if (targetPiece && targetPiece.color === piece.color) {
            return false;
        }

        const dx = toX - fromX;
        const dy = toY - fromY;

        switch (piece.type) {
            case 'general':
                if (toX < 3 || toX > 5 || (piece.color === 'red' ? (toY < 7) : (toY > 2))) return false;
                return Math.abs(dx) + Math.abs(dy) === 1;
            case 'advisor':
                if (toX < 3 || toX > 5 || (piece.color === 'red' ? (toY < 7) : (toY > 2))) return false;
                return Math.abs(dx) === 1 && Math.abs(dy) === 1;
            case 'elephant':
                if (piece.color === 'red' ? toY < 5 : toY > 4) return false; // Cannot cross river
                if (Math.abs(dx) !== 2 || Math.abs(dy) !== 2) return false;
                return !GameState.board[fromY + dy/2][fromX + dx/2]; // Check elephant eye
            case 'horse':
                if (!((Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1))) return false;
                if (Math.abs(dx) === 2) return !GameState.board[fromY][fromX + dx/2];
                else return !GameState.board[fromY + dy/2][fromX];
            case 'chariot':
                if (dx !== 0 && dy !== 0) return false;
                const pathPieces = this.countPiecesOnPath(fromX, fromY, toX, toY);
                return pathPieces === 0;
            case 'cannon':
                if (dx !== 0 && dy !== 0) return false;
                const pathPiecesCannon = this.countPiecesOnPath(fromX, fromY, toX, toY);
                if (targetPiece) return pathPiecesCannon === 1;
                else return pathPiecesCannon === 0;
            case 'soldier':
                const forward = piece.color === 'red' ? -1 : 1;
                if (dy === forward && dx === 0) return true; // Move forward
                const hasCrossedRiver = piece.color === 'red' ? fromY < 5 : fromY > 4;
                if (hasCrossedRiver && dy === 0 && Math.abs(dx) === 1) return true; // Move sideways
                return false;
            default: return false;
        }
    },

    countPiecesOnPath(x1, y1, x2, y2) {
        let count = 0;
        if (x1 === x2) { // Vertical
            for (let y = Math.min(y1, y2) + 1; y < Math.max(y1, y2); y++) {
                if (GameState.board[y][x1]) count++;
            }
        } else { // Horizontal
            for (let x = Math.min(x1, x2) + 1; x < Math.max(x1, x2); x++) {
                if (GameState.board[y1][x]) count++;
            }
        }
        return count;
    },

    isCheckmate() {
        // Simplified checkmate: general is captured
        let redGeneral = false, blackGeneral = false;
        GameState.board.flat().forEach(p => {
            if (p === 'r_general') redGeneral = true;
            if (p === 'b_general') blackGeneral = true;
        });
        if (!redGeneral) return { over: true, winner: 'black' };
        if (!blackGeneral) return { over: true, winner: 'red' };
        return { over: false };
    }
};

// --- Game Controller ---
const GameController = {
    init() {
        const urlParams = new URLSearchParams(window.location.search);
        GameState.room = urlParams.get('room') || localStorage.getItem('xiangqi_room');
        GameState.playerColor = localStorage.getItem('xiangqi_color');

        if (!GameState.room || !GameState.playerColor) {
            window.location.href = 'index.html';
            return;
        }
        
        this.createInitialBoard();
        UI.updatePlayerInfo();
        UI.renderBoard();
        
        GameState.ably = new Ably.Realtime({ key: ABLY_API_KEY });
        GameState.channel = GameState.ably.channels.get(GameState.room);
        GameState.channel.subscribe(msg => this.handleMessage(msg));

        if (GameState.playerColor === 'red') {
            GameState.isMyTurn = true;
            GameState.gameActive = true;
            UI.updateStatus('你的回合，请走棋', 'play');
        } else {
            GameState.isMyTurn = false;
            GameState.gameActive = true;
            UI.updateStatus('等待对手走棋...', 'wait');
        }
        UI.updateButtonStates();
        
        UI.elements.undoBtn.addEventListener('click', () => this.requestUndo());
        UI.elements.surrenderBtn.addEventListener('click', () => this.confirmSurrender());
    },

    createInitialBoard() {
        GameState.board = Array(BOARD_ROWS).fill(null).map(() => Array(BOARD_COLS).fill(null));
        for (const y in initialLayout) {
            for (const x in initialLayout[y]) {
                GameState.board[y][x] = initialLayout[y][x];
            }
        }
    },
    
    handleCellClick(x, y) {
        if (!GameState.gameActive || !GameState.isMyTurn) return;

        const pieceId = GameState.board[y][x];
        const piece = pieceId ? pieceData[pieceId] : null;

        if (GameState.selectedPiece) {
            // Attempt to move
            if (Rules.isValidMove(GameState.selectedPiece.x, GameState.selectedPiece.y, x, y)) {
                this.makeMove(GameState.selectedPiece.x, GameState.selectedPiece.y, x, y, true);
            }
            GameState.selectedPiece = null;
            UI.renderBoard();
        } else {
            // Select a piece
            if (piece && piece.color === GameState.playerColor) {
                GameState.selectedPiece = { x, y, piece };
                UI.renderBoard();
            }
        }
    },

    makeMove(fromX, fromY, toX, toY, isLocal) {
        const movedPieceId = GameState.board[fromY][fromX];
        const capturedPieceId = GameState.board[toY][toX];
        
        GameState.moveHistory.push({ fromX, fromY, toX, toY, movedPieceId, capturedPieceId });
        
        GameState.board[toY][toX] = movedPieceId;
        GameState.board[fromY][fromX] = null;

        if (isLocal) {
            GameState.channel.publish('move', { fromX, fromY, toX, toY });
            GameState.isMyTurn = false;
            UI.updateStatus('等待对手走棋...', 'wait');
            const check = Rules.isCheckmate();
            if (check.over) {
                GameState.channel.publish('game-over', { winner: check.winner });
                this.endGame(check.winner);
            }
        } else {
            GameState.isMyTurn = true;
            UI.updateStatus('你的回合，请走棋', 'play');
        }

        UI.renderBoard();
        UI.updateButtonStates();
    },
    
    requestUndo() {
        UI.updateStatus('已发送悔棋请求...', 'info');
        GameState.channel.publish('undo:request');
        UI.elements.undoBtn.disabled = true;
    },

    confirmSurrender() {
        UI.showModal(`
            <h2 class="text-2xl font-bold text-gray-800 mb-4">确认认输</h2>
            <p class="text-gray-600 mb-6">你确定要认输吗？这将结束本局游戏。</p>
            <div class="flex justify-center space-x-4">
                <button onclick="UI.hideModal()" class="btn btn-tertiary">取消</button>
                <button onclick="GameController.doSurrender()" class="btn btn-danger">确认认输</button>
            </div>
        `);
    },
    
    doSurrender() {
        const winner = GameState.playerColor === 'red' ? 'black' : 'red';
        GameState.channel.publish('game-over', { winner, reason: 'surrender' });
        this.endGame(winner);
    },

    undoLastMove(isRequester) {
        const lastMove = GameState.moveHistory.pop();
        if (!lastMove) return;

        GameState.board[lastMove.fromY][lastMove.fromX] = lastMove.movedPieceId;
        GameState.board[lastMove.toY][lastMove.toX] = lastMove.capturedPieceId;
        
        GameState.isMyTurn = isRequester;
        if(isRequester) {
            UI.updateStatus('你的回合，请走棋', 'play');
        } else {
            UI.updateStatus('等待对手走棋...', 'wait');
        }

        UI.renderBoard();
        UI.updateButtonStates();
    },

    endGame(winner) {
        GameState.gameActive = false;
        GameState.isMyTurn = false;
        const isWinner = winner === GameState.playerColor;
        
        UI.updateStatus(isWinner ? '你获胜了！' : '你失败了', isWinner ? 'win' : 'lose');
        UI.updateButtonStates();

        UI.showModal(`
            <h2 class="text-3xl font-bold mb-4 ${isWinner ? 'text-green-600' : 'text-red-600'}">${isWinner ? '恭喜获胜！' : '惜败'}</h2>
            <p class="text-lg mb-6 text-gray-600">本局游戏已结束。</p>
            <button onclick="window.location.href='index.html'" class="btn btn-primary w-full">返回首页</button>
        `);
    },

    handleMessage(msg) {
        if (!GameState.gameActive && !['game-over', 'undo:accept', 'undo:reject'].includes(msg.name)) return;

        switch (msg.name) {
            case 'move':
                if (!GameState.isMyTurn) {
                    this.makeMove(msg.data.fromX, msg.data.fromY, msg.data.toX, msg.data.toY, false);
                }
                break;
            case 'undo:request':
                if (!GameState.isMyTurn) {
                    UI.showModal(`
                        <h2 class="text-2xl font-bold text-gray-800 mb-4">悔棋请求</h2>
                        <p class="text-gray-600 mb-6">对手请求悔棋，你是否同意？</p>
                        <div class="flex justify-center space-x-4">
                            <button onclick="GameState.channel.publish('undo:reject'); UI.hideModal();" class="btn btn-danger">拒绝</button>
                            <button onclick="GameState.channel.publish('undo:accept'); GameController.undoLastMove(false); UI.hideModal();" class="btn btn-primary">同意</button>
                        </div>
                    `);
                }
                break;
            case 'undo:accept':
                if (GameState.isMyTurn) {
                    this.undoLastMove(true);
                    UI.updateStatus('对方同意悔棋', 'info');
                }
                break;
            case 'undo:reject':
                if (GameState.isMyTurn) {
                    UI.updateStatus('对方拒绝了你的请求', 'info');
                    UI.updateButtonStates();
                }
                break;
            case 'game-over':
                if (GameState.gameActive) {
                    this.endGame(msg.data.winner);
                }
                break;
        }
    },
};

document.addEventListener('DOMContentLoaded', () => GameController.init());