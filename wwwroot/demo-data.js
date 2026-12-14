const demoDishes = [
    { name: 'Mushroom risotto', price: 380 },
    { name: 'Miso noodles', price: 320 },
    { name: 'Garden sandwich', price: 245 },
    { name: 'Tomato soup', price: 180 },
    { name: 'Avocado toast', price: 280 },
    { name: 'Iced tea', price: 110 },
    { name: 'Flat white', price: 155 }
];

function createSampleTickets() {
    const history = Array.from({ length: 276 }, (_, index) => {
        const day = index < 120 ? 724 - index * 3 : index < 237 ? 359 - (index - 120) * 3 : 6 - Math.floor((index - 237) / 6);
        const date = new Date();
        date.setDate(date.getDate() - day);
        date.setHours(11 + index % 6, 15, 0, 0);
        const first = demoDishes[index % demoDishes.length];
        const second = demoDishes[(index * 3 + 4) % demoDishes.length];
        const lines = [{ ...first, quantity: 1 + index % 3 }, { ...second, quantity: 1 }];
        return {
            id: 600 + index, table: 'Table ' + (1 + index % 14), status: 'Completed',
            items: lines.map(line => line.quantity + ' × ' + line.name).join('\n'),
            lines, date
        };
    });
    const active = [
        { table: 'Table 12', dish: 0, qty: 2, status: 'Queued' },
        { table: 'Pickup · Mira', dish: 2, qty: 2, status: 'Queued' },
        { table: 'Table 7', dish: 3, qty: 1, status: 'Preparing' },
        { table: 'Table 4', dish: 1, qty: 2, status: 'Preparing' },
        { table: 'Pickup · Theo', dish: 4, qty: 1, status: 'Ready' },
        { table: 'Table 2', dish: 6, qty: 2, status: 'Completed' }
    ].map((ticket, index) => {
        const line = { ...demoDishes[ticket.dish], quantity: ticket.qty };
        return {
            id: 1001 + index, table: ticket.table, status: ticket.status,
            items: line.quantity + ' × ' + line.name, lines: [line],
            date: new Date(Date.now() - (20 - index * 3) * 60_000)
        };
    });
    return [...history, ...active];
}
