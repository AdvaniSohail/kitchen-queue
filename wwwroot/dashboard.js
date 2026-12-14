const currency = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 0
});
const saleAmount = ticket => (ticket.lines || []).reduce((sum, line) => sum + line.quantity * line.price, 0);

function drawMetricTrend(canvas, values, color) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const baseline = canvas.height - 4;
    const x = index => 4 + index * (canvas.width - 8) / (values.length - 1);
    const max = Math.max(1, ...values);
    const y = value => baseline - value * (baseline - 8) / max;
    function trace() {
        ctx.moveTo(x(0), y(values[0]));
        for (let index = 1; index < values.length; index++) ctx.lineTo(x(index), y(values[index]));
    }
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, color + '50');
    gradient.addColorStop(1, color + '00');
    ctx.beginPath();
    trace();
    ctx.lineTo(x(values.length - 1), baseline);
    ctx.lineTo(x(0), baseline);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    trace();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
}

function renderDashboard() {
    const completed = orders.filter(ticket => ticket.status === 'Completed');
    const pending = orders.length - completed.length;
    const completionDate = ticket => ticket.completedAt || ticket.date;
    const week = salesBuckets('weekly').map(day => {
        const arrivals = orders.filter(ticket => ticket.date >= day.start && ticket.date < day.end);
        const done = completed.filter(ticket => completionDate(ticket) >= day.start && completionDate(ticket) < day.end);
        return [arrivals.length, arrivals.filter(ticket => ticket.status !== 'Completed').length,
            done.length, done.reduce((sum, ticket) => sum + saleAmount(ticket), 0)];
    });
    const totals = [
        ['Orders received', orders.length, '#256bb0'],
        ['Pending', pending, '#ad6c22'],
        ['Completed', completed.length, '#167759'],
        ['Completed order value', staff ? '—' : currency.format(completed.reduce((sum, ticket) => sum + saleAmount(ticket), 0)), '#7952a4']
    ];
    find('dashboard-metrics').replaceChildren(...totals.map(([label, value, color], index) => {
        const metric = make('div', '', 'metric dashboard-metric');
        metric.append(make('span', label), make('strong', String(value)));
        if (!staff) {
            const trend = document.createElement('canvas');
            trend.className = 'metric-trend';
            trend.setAttribute('aria-hidden', 'true');
            trend.width = 230;
            trend.height = 52;
            drawMetricTrend(trend, week.map(day => day[index]), color);
            metric.append(trend, make('small', index === 1 ? 'Pending tickets by arrival day · last 7 days' : 'Last 7 days'));
        }
        return metric;
    }));

    const arrivals = [...orders].sort((a, b) => b.id - a.id).slice(0, 5);
    find('arrival-list').replaceChildren(...arrivals.map(ticket => {
        const entry = make('li', '', 'arrival-row');
        const label = make('div', '', '');
        label.append(make('strong', ticket.table), make('small', 'Ticket #' + ticket.id));
        const details = make('button', 'Details', 'button secondary');
        details.addEventListener('click', () => showDetails(ticket));
        entry.append(label, make('span', ticket.status, 'pill'), details);
        return entry;
    }));
    find('arrival-empty').hidden = arrivals.length > 0;

    find('analytics-note').textContent = staff
        ? 'Sales charts use fictional data. Staff orders don’t record prices or payments.'
        : 'Sales charts show sample order value for completed tickets.';
    find('sales-periods').hidden = !!staff;
    find('sales-chart').hidden = !!staff;
    find('sales-unavailable').hidden = !staff;
    if (staff) {
        find('best-sellers').replaceChildren(make('li', 'Item quantities and values are shown in the demo.', 'lane-empty'));
        return;
    }

    const buckets = salesBuckets(salesPeriod);
    const withinPeriod = completed.filter(ticket => completionDate(ticket) >= buckets[0].start &&
        completionDate(ticket) < buckets[buckets.length - 1].end);
    const previousDate = new Date();
    if (salesPeriod === 'yearly') previousDate.setFullYear(previousDate.getFullYear() - 1);
    else previousDate.setDate(previousDate.getDate() - (salesPeriod === 'monthly' ? 28 : 7));
    const previousBuckets = salesBuckets(salesPeriod, previousDate);
    const bucketValue = bucket => completed.filter(ticket => completionDate(ticket) >= bucket.start &&
        completionDate(ticket) < bucket.end).reduce((total, ticket) => total + saleAmount(ticket), 0);
    renderSalesChart(buckets.map((bucket, index) => ({
        ...bucket, value: bucketValue(bucket), previous: bucketValue(previousBuckets[index])
    })));

    const sold = new Map();
    for (const ticket of withinPeriod) {
        for (const line of ticket.lines || []) {
            const item = sold.get(line.name) || { quantity: 0, value: 0 };
            item.quantity += line.quantity;
            item.value += line.quantity * line.price;
            sold.set(line.name, item);
        }
    }
    const best = [...sold.entries()].sort((a, b) => b[1].value - a[1].value).slice(0, 5);
    find('best-sellers').replaceChildren(...best.map(([dish, item], index) => {
        const entry = make('li', '', 'seller-row');
        const description = make('div', '', '');
        description.append(make('strong', dish), make('small', item.quantity + ' sold'));
        const share = make('span', '', 'seller-bar');
        share.style.width = item.value * 100 / best[0][1].value + '%';
        description.append(share);
        entry.append(make('span', String(index + 1), 'seller-rank'), description,
            make('strong', currency.format(item.value)));
        return entry;
    }));
}
