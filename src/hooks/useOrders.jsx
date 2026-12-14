import { useState, useMemo, useCallback } from 'react';

// Telegram delivery notification config.
// Set these in Vercel: Project Settings -> Environment Variables
const BOT_TOKEN = import.meta.env.VITE_BOT_TOKEN || 'YOUR_BOT_TOKEN';
const DELIVERY_CHAT_ID = import.meta.env.VITE_DELIVERY_CHAT_ID || 'YOUR_DELIVERY_GROUP_ID';

const useOrders = (menuItems = []) => {
    // orders maps itemId -> quantity
    const [orders, setOrders] = useState({});

    const addToOrder = useCallback((itemId) => {
        setOrders((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
    }, []);

    const incrementOrder = addToOrder;

    const decrementOrder = useCallback((itemId) => {
        setOrders((prev) => {
            const next = { ...prev };
            const quantity = (next[itemId] || 0) - 1;
            if (quantity <= 0) {
                delete next[itemId];
            } else {
                next[itemId] = quantity;
            }
            return next;
        });
    }, []);

    const updateOrder = useCallback((itemId, newQuantity) => {
        setOrders((prev) => {
            const quantity = Math.max(0, Math.floor(Number(newQuantity) || 0));
            const next = { ...prev };
            if (quantity === 0) {
                delete next[itemId];
            } else {
                next[itemId] = quantity;
            }
            return next;
        });
    }, []);

    const totalOrderCount = useMemo(
        () => Object.values(orders).reduce((acc, qty) => acc + qty, 0),
        [orders]
    );

    const calculateTotalPrice = useCallback(
        (items = menuItems) =>
            (items || []).reduce(
                (total, item) => total + (orders[item.id] || 0) * (item.price || 0),
                0
            ),
        [orders, menuItems]
    );

    const confirmOrder = async (comment = '') => {
        // 1. Resolve cart items from the menu and current quantities
        const cartItems = (menuItems || []).filter((item) => orders[item.id]);
        if (cartItems.length === 0) return false;

        // 2. Data retrieval from LocalStorage / Telegram WebApp
        const userPhone = localStorage.getItem('user_phone') || 'Not Provided';
        const userAddress = localStorage.getItem('user_address') || 'Pick up at store';
        const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user?.username || 'Guest';

        // 3. Format message for the delivery man
        const message = `
🚀 *NEW ORDER RECEIVED*
-----------------------
👤 *Customer:* @${tgUser}
📞 *Phone:* ${userPhone}
📍 *Address:* ${userAddress}
📝 *Comment:* ${comment || 'None'}

🛒 *Items:*
 ${cartItems.map((item) => `- ${item.name} x${orders[item.id]}`).join('\n')}

💰 *Total:* ${calculateTotalPrice(cartItems)}
        `;

        // 4. Direct fetch to Telegram (the 'Ghost' backend)
        try {
            const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: DELIVERY_CHAT_ID,
                    text: message,
                    parse_mode: 'Markdown'
                })
            });
            return response.ok;
        } catch (error) {
            console.error('Order Failed:', error);
            return false;
        }
    };

    return {
        orders,
        addToOrder,
        incrementOrder,
        decrementOrder,
        updateOrder,
        confirmOrder,
        totalOrderCount,
        calculateTotalPrice
    };
};

export default useOrders;
