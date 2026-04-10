const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// 提供静态文件服务 (html, css, js, 图片)
app.use(express.static(__dirname));

// 数据库文件路径
const DB_FILE = path.join(__dirname, 'database.json');

// 初始化数据中心
let appData = {
    visitedCities: [], // 大家的足迹标黄记录
    customData: []     // 大家搜出来的星图城市
};

// 启动时读取历史数据 (实现永久记忆)
if (fs.existsSync(DB_FILE)) {
    const rawData = fs.readFileSync(DB_FILE);
    appData = JSON.parse(rawData);
}

function saveData() {
    fs.writeFileSync(DB_FILE, JSON.stringify(appData, null, 2));
}

io.on('connection', (socket) => {
    console.log('✨ 一位旅行者加入了星图');

    // 刚进来的用户，接收所有历史数据
    socket.emit('initData', appData);

    // 接收“标记/取消足迹”指令
    socket.on('toggleVisit', (data) => {
        const { id, guideData } = data;

        if (appData.visitedCities.includes(id)) {
            appData.visitedCities = appData.visitedCities.filter(cityId => cityId !== id);
        } else {
            appData.visitedCities.push(id);
            // 如果是新搜出来的城市，自动加入星图
            const isNative = guideData && guideData.isNative;
            const isSaved = appData.customData.some(d => d.id === id);
            if (!isNative && !isSaved && guideData) {
                appData.customData.push(guideData);
            }
        }

        saveData();
        io.emit('syncData', appData); // 广播给所有人
    });

    // 接收“收入/移出星图”指令
    socket.on('toggleStar', (guideData) => {
        const id = guideData.id;
        const isSaved = appData.customData.some(d => d.id === id);

        if (isSaved) {
            appData.customData = appData.customData.filter(d => d.id !== id);
        } else {
            appData.customData.push(guideData);
        }

        saveData();
        io.emit('syncData', appData); // 广播给所有人
    });

    socket.on('disconnect', () => {
        console.log('🌙 一位旅行者离开了');
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`\n======================================`);
    console.log(`🚀 星图服务器已启动！`);
    console.log(`👉 请在浏览器访问: http://localhost:${PORT}`);
    console.log(`======================================\n`);
});