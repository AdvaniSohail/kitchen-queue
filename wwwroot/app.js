const stages = ['Queued', 'Preparing', 'Ready', 'Completed'];
const advanceLabels = ['Start preparing', 'Mark ready', 'Complete order'];
const find = id => document.getElementById(id);
const search = find('search-orders');
const statusFilter = find('filter-status');
const sort = find('sort-orders');
const notice = find('notice');
const login = find('login-form');
const orderForm = find('order-form');
const orderLines = find('order-lines');
const loginDialog = find('login-dialog');
const ticketDialog = find('ticket-dialog');
const detailsDialog = find('details-dialog');

let staff = null;
let demoTickets;
let orders;
let nextDemoId;
let busy = false;
let view = 'home';
let demoRole = 'Counter';
let polling = false;

function make(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
}

function resetDemo() {
    demoTickets = createSampleTickets();
    nextDemoId = 1007;
}

function syncMode() {
    const isHome = view === 'home';
    const isDashboard = view === 'dashboard';
    const role = staff?.role || demoRole;
    find('home-screen').hidden = !isHome;
    find('workspace').hidden = isHome;
    find('workspace').dataset.workspace = role === 'Kitchen' ? 'kitchen' : 'counter';
    find('dashboard').hidden = !isDashboard;
    find('orders-view').hidden = isDashboard;
    find('demo-home-link').hidden = !!staff;
    find('dashboard-link').hidden = role !== 'Kitchen';
    find('dashboard-link').setAttribute('aria-current', isDashboard ? 'page' : 'false');
    find('orders-link').setAttribute('aria-current', !isDashboard ? 'page' : 'false');
    find('session-label').textContent = staff ? role + ' staff' : isHome ? 'Interactive demo' : (role === 'Kitchen' ? 'Admin-side demo' : 'Counter-side demo');
    find('board-heading').textContent = isDashboard ? 'Kitchen dashboard' : role === 'Kitchen' ? 'Kitchen orders' : 'Service board';
    find('board-description').textContent = isDashboard
        ? 'Monitor incoming tickets and review kitchen performance.'
        : role === 'Kitchen' ? 'Prepare orders and move them through to completion.' : 'Create tickets and follow their progress through the kitchen.';
    find('open-login').hidden = !!staff;
    find('logout').hidden = !staff;
    find('reset-demo').hidden = !!staff;
    find('refresh-board').hidden = !staff;
    find('new-ticket').hidden = isDashboard || role !== 'Counter';
}

const ticketListObserver = new ResizeObserver(entries => {
    for (const entry of entries) fitVisibleTickets(entry.target);
});

function fitVisibleTickets(list) {
    const cards = [...list.children].slice(0, 5);
    if (!list.clientWidth || cards.length < 5) return;
    const height = cards[4].getBoundingClientRect().bottom - cards[0].getBoundingClientRect().top;
    list.style.maxBlockSize = Math.ceil(height) + 'px';
}

function openView(next) {
    ticketListObserver.disconnect();
    view = next;
    notice.textContent = '';
    search.value = '';
    statusFilter.value = '';
    syncMode();
    if (view !== 'home') renderBoard();
}

function showDemo() {
    staff = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    if (ticketDialog.open) ticketDialog.close();
    if (detailsDialog.open) detailsDialog.close();
    orders = demoTickets;
    openView('home');
}

async function request(url, data) {
    const headers = {};
    if (staff) headers.Authorization = 'Bearer ' + staff.accessToken;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, data === undefined ? { headers } : {
        method: 'POST', headers, body: JSON.stringify(data)
    });

    if (!response.ok) {
        if (response.status === 401 && staff) {
            showDemo();
            throw new Error('Your staff session ended. Sign in again.');
        }
        const body = await response.json().catch(() => ({}));
        const error = new Error(body.message || 'The request could not be completed.');
        error.status = response.status;
        throw error;
    }

    return response.json();
}

async function refreshStaff(reportArrivals = false) {
    const currentStaff = staff;
    const result = await request('/api/orders');
    if (currentStaff !== staff) return;
    const previous = new Set(orders.map(ticket => ticket.id));
    if (JSON.stringify(orders) === JSON.stringify(result)) return;
    const newCount = result.filter(ticket => !previous.has(ticket.id)).length;
    orders = result;
    renderBoard();
    if (reportArrivals && newCount) notice.textContent = newCount + (newCount === 1 ? ' new ticket arrived.' : ' new tickets arrived.');
}

function ticketContents(ticket) {
    const list = make('ul', '');
    const notes = [];
    for (const line of ticket.items.split('\n').filter(Boolean)) {
        if (line.startsWith('Note: ')) notes.push(make('p', line, 'ticket-note'));
        else list.append(make('li', line));
    }
    return [list, ...notes];
}

function showDetails(ticket) {
    find('details-heading').textContent = 'Ticket #' + ticket.id;
    const progress = document.createElement('ol');
    progress.className = 'ticket-progress';
    progress.setAttribute('aria-label', 'Order progress');
    for (const stage of stages) {
        const step = make('li', stage);
        if (ticket.status === stage) step.setAttribute('aria-current', 'step');
        progress.append(step);
    }

    find('ticket-details').replaceChildren(make('p', ticket.table), progress, ...ticketContents(ticket));
    detailsDialog.showModal();
}

async function advance(ticket, button) {
    if (busy) return;
    const currentStaff = staff;
    const next = stages[stages.indexOf(ticket.status) + 1];
    busy = true;
    button.disabled = true;
    try {
        if (currentStaff) {
            const updated = await request('/api/orders/' + ticket.id + '/advance', { expectedStatus: ticket.status });
            if (currentStaff !== staff) return;
            orders = orders.map(order => order.id === updated.id ? updated : order);
        } else {
            demoTickets = demoTickets.map(order => order.id === ticket.id ? { ...order, status: next, completedAt: next === 'Completed' ? new Date() : null } : order);
            orders = demoTickets;
        }
        renderBoard();
        notice.textContent = 'Ticket #' + ticket.id + ' moved to ' + next + '.';
    } catch (error) {
        if (error.status === 409 && currentStaff === staff) await refreshStaff().catch(() => {});
        notice.textContent = error.message;
    } finally {
        busy = false;
        button.disabled = false;
    }
}

function renderTicket(ticket) {
    const card = make('article', '', 'ticket');
    const heading = make('div', '', 'ticket-heading');
    heading.append(make('strong', ticket.table), make('span', '#' + ticket.id));
    const actions = make('div', '', 'ticket-actions');
    const details = make('button', 'Details', 'button secondary');
    details.addEventListener('click', () => showDetails(ticket));
    actions.append(details);
    const actionLabel = advanceLabels[stages.indexOf(ticket.status)];
    if (actionLabel && (staff?.role || demoRole) === 'Kitchen') {
        const action = make('button', actionLabel, 'button primary');
        action.addEventListener('click', () => advance(ticket, action));
        actions.append(action);
    }
    card.append(heading, ...ticketContents(ticket), actions);
    return card;
}

function renderBoard() {
    ticketListObserver.disconnect();
    if (view === 'dashboard') {
        renderDashboard();
        return;
    }
    const term = search.value.trim().toLowerCase();
    const selectedStage = statusFilter.value;
    const direction = sort.value === 'newest' ? -1 : 1;
    const filtered = orders.filter(ticket => (!selectedStage || ticket.status === selectedStage) &&
        (ticket.id + ' ' + ticket.table + ' ' + ticket.items).toLowerCase().includes(term));
    filtered.sort((first, second) => direction * (first.id - second.id));
    find('results-summary').textContent = filtered.length + ' of ' + orders.length + ' tickets shown';

    const totals = Object.fromEntries(stages.map(stage => [stage, 0]));
    for (const ticket of orders) if (Object.hasOwn(totals, ticket.status)) totals[ticket.status]++;
    find('metrics').replaceChildren(...stages.map(stage => {
        const metric = make('div', '', 'metric');
        metric.append(make('span', stage), make('strong', String(totals[stage])));
        return metric;
    }));

    find('order-lanes').replaceChildren(...stages.filter(stage => !selectedStage || stage === selectedStage).map(stage => {
        const lane = make('section', '', 'lane');
        lane.dataset.stage = stage;
        const header = make('div', '', 'lane-header');
        const tickets = filtered.filter(ticket => ticket.status === stage);
        header.append(make('h3', stage), make('span', String(tickets.length)));
        lane.append(header);
        if (!tickets.length) {
            lane.append(make('p', 'No matching tickets', 'lane-empty'));
            return lane;
        }
        const list = make('div', '', 'lane-tickets');
        list.append(...tickets.map(renderTicket));
        if (tickets.length > 5) {
            list.classList.add('has-scroll');
            list.tabIndex = 0;
            list.setAttribute('role', 'region');
            list.setAttribute('aria-label', stage + ' tickets');
            ticketListObserver.observe(list);
        }
        lane.append(list);
        return lane;
    }));
    for (const list of document.querySelectorAll('.lane-tickets.has-scroll')) fitVisibleTickets(list);
}

function updateLineButtons() {
    const buttons = orderLines.querySelectorAll('.remove-line');
    for (const button of buttons) button.hidden = buttons.length === 1;
    find('add-line').hidden = buttons.length >= 8;
}

function addLine() {
    const line = find('line-template').content.firstElementChild.cloneNode(true);
    line.querySelector('.remove-line').addEventListener('click', () => {
        line.remove();
        updateLineButtons();
    });
    orderLines.append(line);
    updateLineButtons();
    return line;
}

for (const dish of demoDishes) {
    const option = make('option', currency.format(dish.price));
    option.value = dish.name;
    find('demo-dishes').append(option);
}
function openDemoLink() {
    if (staff) return;
    if (location.hash === '#admin-demo') {
        demoRole = 'Kitchen';
        openView('dashboard');
    } else if (location.hash === '#counter-demo') {
        demoRole = 'Counter';
        openView('orders');
    } else {
        openView('home');
    }
}

for (const id of ['open-admin-demo', 'open-counter-demo', 'demo-home-link']) {
    find(id).addEventListener('click', event => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (location.hash !== event.currentTarget.hash) history.pushState(null, '', event.currentTarget.hash);
        openDemoLink();
    });
}
window.addEventListener('popstate', openDemoLink);
window.addEventListener('hashchange', openDemoLink);
find('dashboard-link').addEventListener('click', () => openView('dashboard'));
find('orders-link').addEventListener('click', () => openView('orders'));
setInterval(async () => {
    if (document.hidden || staff?.role !== 'Kitchen' || busy || polling) return;
    polling = true;
    try { await refreshStaff(true); }
    catch (error) { if (!staff) notice.textContent = error.message; }
    finally { polling = false; }
}, 10000);

for (const stage of stages) {
    const option = make('option', stage);
    option.value = stage;
    statusFilter.append(option);
}
search.addEventListener('input', renderBoard);
statusFilter.addEventListener('change', renderBoard);
sort.addEventListener('change', renderBoard);
for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => button.closest('dialog').close());
}
find('add-line').addEventListener('click', () => addLine().querySelector('[name="dish"]').focus());
find('new-ticket').addEventListener('click', () => {
    orderForm.reset();
    orderForm.querySelector('.dialog-error').textContent = '';
    orderLines.replaceChildren();
    addLine();
    ticketDialog.showModal();
});
find('reset-demo').addEventListener('click', () => {
    resetDemo();
    orders = demoTickets;
    renderBoard();
    notice.textContent = 'Sample queue reset.';
});
find('open-login').addEventListener('click', () => {
    login.reset();
    login.querySelector('.dialog-error').textContent = '';
    loginDialog.showModal();
});
find('logout').addEventListener('click', () => {
    showDemo();
    notice.textContent = 'Signed out of the staff workspace.';
});
find('refresh-board').addEventListener('click', async () => {
    try {
        await refreshStaff();
        notice.textContent = 'Staff queue refreshed.';
    } catch (error) {
        notice.textContent = error.message;
    }
});

login.addEventListener('submit', async event => {
    event.preventDefault();
    const button = login.querySelector('[type="submit"]');
    const errorLabel = login.querySelector('.dialog-error');
    errorLabel.textContent = '';
    button.disabled = true;
    try {
        staff = await request('/api/auth/login', Object.fromEntries(new FormData(login)));
        await refreshStaff();
        login.reset();
        loginDialog.close();
        openView(staff.role === 'Kitchen' ? 'dashboard' : 'orders');
        notice.textContent = 'Signed in to the staff workspace.';
    } catch (error) {
        showDemo();
        errorLabel.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

orderForm.addEventListener('submit', async event => {
    event.preventDefault();
    const formData = new FormData(orderForm);
    const table = formData.get('table').trim();
    const dishes = formData.getAll('dish').map(dish => dish.trim());
    const quantities = formData.getAll('quantity');
    const note = formData.get('note').trim();
    const lines = dishes.map((dish, index) => quantities[index] + ' × ' + dish);
    if (note) lines.push('Note: ' + note);
    const items = lines.join('\n');
    const errorLabel = orderForm.querySelector('.dialog-error');
    if (!table || dishes.some(dish => !dish) || items.length > 200) {
        errorLabel.textContent = 'Enter a table and item names. Keep the combined ticket under 200 characters.';
        return;
    }

    const button = orderForm.querySelector('[type="submit"]');
    const currentStaff = staff;
    errorLabel.textContent = '';
    button.disabled = true;
    try {
        let order;
        if (currentStaff) {
            order = await request('/api/orders', { table, items });
            if (currentStaff !== staff) return;
            orders = [...orders, order];
        } else {
            const pricedLines = dishes.flatMap((name, index) => {
                const dish = demoDishes.find(entry => entry.name.toLowerCase() === name.toLowerCase());
                return dish ? [{ ...dish, quantity: Number(quantities[index]) }] : [];
            });
            order = { id: nextDemoId++, table, items, status: 'Queued', lines: pricedLines, date: new Date() };
            demoTickets.push(order);
            orders = demoTickets;
        }
        search.value = '';
        statusFilter.value = '';
        ticketDialog.close();
        renderBoard();
        notice.textContent = 'Ticket #' + order.id + ' added to the queue.';
    } catch (error) {
        (ticketDialog.open ? errorLabel : notice).textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

resetDemo();
orders = demoTickets;
openDemoLink();
