const ABLY_API_KEY = 'nc5NGw.wSmsXg:SMs5pD5aJ4hGMvNZnd7pJp2lYS2X1iCmWm_yeLx_pkk';
const realtime = new Ably.Realtime({ key: ABLY_API_KEY });

document.addEventListener('DOMContentLoaded', () => {
    const createRoomBtn = document.getElementById('createRoomBtn');
    const joinRoomBtn = document.getElementById('joinRoomBtn');
    const roomCodeInput = document.getElementById('roomCodeInput');
    const notificationEl = document.getElementById('notification');
    const actionPanel = document.getElementById('action-panel');
    const waitingPanel = document.getElementById('waiting-panel');
    const displayRoomCode = document.getElementById('displayRoomCode');
    const copyCodeBtn = document.getElementById('copyCodeBtn');
    const copyFeedback = document.getElementById('copy-feedback');

    const showNotification = (message, type = 'error', duration = 3000) => {
        notificationEl.innerHTML = `<div class="p-3 rounded-lg text-sm font-medium ${type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">${message}</div>`;
        setTimeout(() => {
            notificationEl.innerHTML = '';
        }, duration);
    };

    const generateRoomCode = () => {
        return Math.random().toString(36).substring(2, 8).toUpperCase();
    };

    createRoomBtn.addEventListener('click', () => {
        createRoomBtn.disabled = true;
        const roomCode = generateRoomCode();
        
        localStorage.setItem('xiangqi_room', roomCode);
        localStorage.setItem('xiangqi_color', 'red');

        displayRoomCode.textContent = roomCode;
        actionPanel.classList.add('hidden');
        waitingPanel.classList.remove('hidden');

        const channel = realtime.channels.get(roomCode);
        channel.presence.enter({ player: 'red' });

        // Wait for the black player to join
        channel.presence.subscribe('enter', (member) => {
            if (member.data.player === 'black') {
                window.location.href = `game.html?room=${roomCode}`;
            }
        });
    });

    joinRoomBtn.addEventListener('click', async () => {
        const roomCode = roomCodeInput.value.trim().toUpperCase();
        if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
            showNotification('请输入有效的6位房间码');
            return;
        }

        joinRoomBtn.disabled = true;
        joinRoomBtn.innerHTML = '<div class="spinner"></div>';
        
        try {
            const channel = realtime.channels.get(roomCode);
            const presence = await channel.presence.get();

            if (presence.length === 0) {
                showNotification('房间不存在或已过期');
            } else if (presence.length === 1 && presence[0].data.player === 'red') {
                localStorage.setItem('xiangqi_room', roomCode);
                localStorage.setItem('xiangqi_color', 'black');
                await channel.presence.enter({ player: 'black' });
                window.location.href = `game.html?room=${roomCode}`;
            } else {
                showNotification('房间已满或无法加入');
            }
        } catch (error) {
            console.error('Error joining room:', error);
            showNotification('加入房间时发生错误');
        } finally {
            joinRoomBtn.disabled = false;
            joinRoomBtn.textContent = '加入';
        }
    });
    
    roomCodeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            joinRoomBtn.click();
        }
    });

    roomCodeInput.addEventListener('input', (e) => {
        e.target.value = e.target.value.toUpperCase();
    });

    copyCodeBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(displayRoomCode.textContent).then(() => {
            copyFeedback.textContent = '已复制到剪贴板！';
            setTimeout(() => {
                copyFeedback.textContent = '';
            }, 2000);
        });
    });
});