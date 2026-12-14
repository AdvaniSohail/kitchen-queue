const chartCurrency = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 0
});
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

let salesPeriod = 'weekly';
let chartSeries = [];

function salesBuckets(period, today = new Date()) {
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    if (period === 'yearly') {
        return Array.from({ length: 12 }, (_, index) => {
            const start = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1);
            return {
                start,
                end: index === 11 ? end : new Date(start.getFullYear(), start.getMonth() + 1, 1),
                label: monthLabel.format(start)
            };
        });
    }
    const count = period === 'monthly' ? 4 : 7;
    const span = period === 'monthly' ? 7 : 1;
    return Array.from({ length: count }, (_, index) => {
        const start = new Date(end);
        start.setDate(start.getDate() - (count - index) * span);
        const next = new Date(start);
        next.setDate(next.getDate() + span);
        return { start, end: next, label: period === 'monthly' ? shortDate.format(start) : weekday.format(start) };
    });
}

function drawSalesChart() {
    const canvas = document.getElementById('sales-canvas');
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || !chartSeries.length) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    const left = width < 360 ? 47 : 60;
    const right = width - 12;
    const top = 16;
    const bottom = height - 28;
    const highest = Math.max(1, ...chartSeries.flatMap(point => [point.value, point.previous]));
    const increment = 10 ** Math.floor(Math.log10(highest));
    const limit = Math.ceil(highest / increment) * increment;
    const x = index => left + (right - left) * index / Math.max(1, chartSeries.length - 1);
    const y = value => bottom - (bottom - top) * value / limit;
    ctx.font = '11px system-ui';
    ctx.fillStyle = '#50695e';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let index = 0; index <= 4; index++) {
        const value = limit * index / 4;
        const row = y(value);
        ctx.strokeStyle = '#dce8df';
        ctx.beginPath();
        ctx.moveTo(left, row);
        ctx.lineTo(right, row);
        ctx.stroke();
        ctx.fillText(chartCurrency.format(value), left - 6, row, left - 8);
    }

    function plot(key, color, dashed) {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.25;
        ctx.setLineDash(dashed ? [5, 4] : []);
        ctx.beginPath();
        chartSeries.forEach((point, index) => {
            if (index === 0) ctx.moveTo(x(index), y(point[key]));
            else ctx.lineTo(x(index), y(point[key]));
        });
        ctx.stroke();
        ctx.setLineDash([]);
        chartSeries.forEach((point, index) => {
            ctx.beginPath();
            ctx.arc(x(index), y(point[key]), width < 360 ? 2 : 3, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    plot('previous', '#ad6c22', true);
    plot('value', '#167759', false);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#50695e';
    chartSeries.forEach((point, index) => {
        if (chartSeries.length > 7 && width < 620 && index % 2 !== 0 && index !== chartSeries.length - 1) return;
        ctx.fillText(point.label, Math.min(right - 8, Math.max(left, x(index))), bottom + 17, 36);
    });
}

function renderSalesChart(points) {
    chartSeries = points;
    const total = points.reduce((sum, point) => sum + point.value, 0);
    const previous = points.reduce((sum, point) => sum + point.previous, 0);
    document.getElementById('sales-total').textContent = chartCurrency.format(total);
    document.getElementById('sales-peak').textContent = 'Previous period: ' + chartCurrency.format(previous);
    const data = document.getElementById('sales-values');
    data.replaceChildren(...points.map(point => {
        const item = document.createElement('li');
        const label = shortDate.format(point.start);
        const end = new Date(point.end);
        end.setDate(end.getDate() - 1);
        item.textContent = label + (end.getTime() > point.start.getTime() ? ' to ' + shortDate.format(end) : '')
            + ' — ' + chartCurrency.format(point.value) + ' current, ' + chartCurrency.format(point.previous) + ' previous';
        return item;
    }));
    drawSalesChart();
}

const chartObserver = new ResizeObserver(drawSalesChart);
chartObserver.observe(document.getElementById('sales-canvas'));

for (const button of document.querySelectorAll('[data-sales-period]')) {
    button.addEventListener('click', () => {
        salesPeriod = button.dataset.salesPeriod;
        for (const option of document.querySelectorAll('[data-sales-period]')) {
            option.setAttribute('aria-pressed', String(option === button));
        }
        renderDashboard();
    });
}
