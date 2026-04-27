// ════════════════════════════════════════════
// ЛАВКА — Бэкенд для уведомлений о заказах
// Разворачивается на Render.com (бесплатно)
// ════════════════════════════════════════════

const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// ── НАСТРОЙКИ ──────────────────────────────
// Эти значения задаются через переменные окружения на Render.com
const BOT_TOKEN   = process.env.BOT_TOKEN;    // токен от @BotFather
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID; // ваш Telegram ID (узнайте через @userinfobot)

// ── ОТПРАВКА СООБЩЕНИЯ В TELEGRAM ──────────
async function sendTelegram(chatId, text) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML'
    })
  });
  return res.json();
}

// ── ЭНДПОИНТ: НОВЫЙ ЗАКАЗ ──────────────────
app.post('/order', async (req, res) => {
  try {
    const order = req.body;

    // Форматируем список товаров
    const itemsList = order.items
      .map(i => `  • ${i.name} × ${i.qty} = ${i.price * i.qty} р`)
      .join('\n');

    // Ссылка на профиль покупателя (если пришёл из Telegram)
    const buyerLink = order.tgUsername
      ? `@${order.tgUsername}`
      : order.tgFirstName
        ? order.tgFirstName
        : 'Неизвестен';

    // Сообщение администратору
    const adminMsg = `
🛒 <b>НОВЫЙ ЗАКАЗ #${order.id}</b>

👤 <b>Покупатель:</b> ${order.customer}
📱 <b>Телефон:</b> ${order.phone}
${order.comment ? `💬 <b>Комментарий:</b> ${order.comment}\n` : ''}🔗 <b>Telegram:</b> ${buyerLink}

📦 <b>Состав заказа:</b>
${itemsList}

${order.discount > 0 ? `🎟 <b>Промокод:</b> ${order.promoCode} (−${order.discount} р)\n` : ''}💰 <b>ИТОГО: ${order.total} р</b>
📅 <b>Дата:</b> ${order.created}

<i>Статус: Новый ⏳</i>
    `.trim();

    // Отправляем уведомление администратору
    await sendTelegram(ADMIN_CHAT_ID, adminMsg);

    // Подтверждение покупателю (если знаем его Telegram ID)
    if (order.tgUserId) {
      const buyerMsg = `
✅ <b>Ваш заказ #${order.id} принят!</b>

${order.items.map(i => `• ${i.name} × ${i.qty}`).join('\n')}

💰 Итого: <b>${order.total} р</b>

В среднем заказ готов за 2 дня. Мы напишем вам, как только он будет готов к получению. 🎉
      `.trim();
      await sendTelegram(order.tgUserId, buyerMsg);
    }

    res.json({ ok: true, orderId: order.id });

  } catch (err) {
    console.error('Order error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── ЭНДПОИНТ: ИЗМЕНЕНИЕ СТАТУСА ЗАКАЗА ────
app.post('/order/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, tgUserId, customerName } = req.body;

    const statusMessages = {
      confirmed: '✅ Ваш заказ подтверждён! Мы начали его готовить.',
      ready: '🎉 Ваш заказ готов к получению! Приходите за ним.',
      done: '👍 Спасибо за покупку! Будем рады видеть вас снова.'
    };

    if (tgUserId && statusMessages[status]) {
      await sendTelegram(tgUserId, `${statusMessages[status]}\n\n<i>Заказ #${id}</i>`);
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('Status error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── ПРОВЕРКА РАБОТОСПОСОБНОСТИ ─────────────
app.get('/', (req, res) => {
  res.send('🥛 ЛАВКА Backend работает! Версия 1.0');
});

// ── ЗАПУСК СЕРВЕРА ─────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Сервер запущен на порту ${PORT}`);
  console.log(`BOT_TOKEN: ${BOT_TOKEN ? '✅ установлен' : '❌ НЕ УСТАНОВЛЕН'}`);
  console.log(`ADMIN_CHAT_ID: ${ADMIN_CHAT_ID ? '✅ установлен' : '❌ НЕ УСТАНОВЛЕН'}`);
});
