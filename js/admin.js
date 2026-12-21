// ===== ПОДКЛЮЧЕНИЕ К SUPABASE =====
const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== ПРОВЕРКА: ПУСКАТЬ ЛИ В АДМИНКУ? =====
async function checkAdminAuth() {
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        window.location.href = 'index.html';
    }
}
checkAdminAuth();

// ===== 1. ЗАГРУЗКА И ОТРИСОВКА ПРАЙСА ИЗ SUPABASE =====
async function renderPriceAdmin() {
    const list = document.getElementById('categoriesList');
    if (!list) return;

    const mainContainer = document.querySelector('.admin-main');
    const savedWindowScroll = window.scrollY;
    const savedContainerScroll = mainContainer ? mainContainer.scrollTop : 0;

    list.innerHTML = '<p style="padding: 20px; color: #666;">Загрузка данных из базы...</p>';

    try {
        const { data: categories, error } = await _supabase
            .from('categories')
            .select(`id, title, items ( id, name, price )`)
            .order('id', { ascending: true });

        if (error) throw error;

        categories.forEach(cat => {
            if (cat.items) {
                cat.items.sort((a, b) => a.id - b.id);
            }
        });

        list.innerHTML = '';

        if (!categories || categories.length === 0) {
            list.innerHTML = '<p style="padding: 20px; color: #d9534f;">В базе данных нет категорий. Добавьте первую!</p>';
            return;
        }

        categories.forEach((cat) => {
            const itemsList = cat.items || [];
            const catHTML = `
                <div class="admin-card">
                    <div class="admin-card__header">
                        <input type="text" class="admin-input admin-input--category-title" value="${escapeAdminHTML(cat.title)}" onchange="updateCategoryName('${cat.id}', this.value)">
                        <div class="admin-card__actions">
                            <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteCategory('${cat.id}')">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                        </div>
                    </div>
                    <div class="admin-card__body">
                        <table class="admin-table">
                            <thead><tr><th>Название</th><th>Цена</th><th style="width: 100px;"></th></tr></thead>
                            <tbody>
                                ${itemsList.map((item) => `
                                    <tr>
                                        <td><input type="text" class="admin-input" value="${item.name}" onchange="updateItemName(${item.id}, this.value)"></td>
                                        <td><input type="text" class="admin-input admin-input--price" value="${item.price}" onchange="updateItemPrice(${item.id}, this.value)"></td>
                                        <td>
                                            <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteItem(${item.id})">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                            </button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                                ${itemsList.map((item) => `
                                    <tr>
                                        <td><input type="text" class="admin-input" value="${escapeAdminHTML(item.name)}" onchange="updateItemName('${item.id}', this.value)"></td>
                                        <td><input type="text" class="admin-input admin-input--price" value="${escapeAdminHTML(item.price)}" onchange="updateItemPrice('${item.id}', this.value)"></td>
                                        <td>
                                            <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteItem('${item.id}')">
                    </div>
                </div>
            `;
            list.insertAdjacentHTML('beforeend', catHTML);
        });

        window.scrollTo(0, savedWindowScroll);
        if (mainContainer) mainContainer.scrollTop = savedContainerScroll;

    } catch (err) {
        console.error(err);
        list.innerHTML = `<p style="padding: 20px; color: red;">Ошибка загрузки: ${err.message}</p>`;
    }
}

// ===== 2. ОБНОВЛЕНИЕ ДАННЫХ =====
window.updateCategoryName = async (id, val) => {
    const { error } = await _supabase.from('categories').update({ title: val }).eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

window.updateItemName = async (id, val) => {
    const { error } = await _supabase.from('items').update({ name: val }).eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

window.updateItemPrice = async (id, val) => {
    const { error } = await _supabase.from('items').update({ price: val }).eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

window.deleteCategory = async (id) => {
    if (confirm('Удалить категорию и все услуги в ней?')) {
        await _supabase.from('items').delete().eq('category_id', id);
        await _supabase.from('categories').delete().eq('id', id);
        renderPriceAdmin();
    }
};

window.addItem = async (catId) => {
    await _supabase.from('items').insert([{ name: "Новая услуга", price: "0", category_id: catId }]);
    renderPriceAdmin();
};

window.deleteItem = async (id) => {
    await _supabase.from('items').delete().eq('id', id);
    renderPriceAdmin();
};

// ===== 3. КНОПКА ДОБАВЛЕНИЯ КАТЕГОРИИ =====
document.getElementById('addCategoryBtn').addEventListener('click', async () => {
    const { error } = await _supabase.from('categories').insert([{ title: "Новая категория" }]);
    if (error) alert('Ошибка добавления: ' + error.message);
    renderPriceAdmin();
});

document.getElementById('saveAllBtn').addEventListener('click', () => {
    alert('Все изменения уже сохранены в базе данных Supabase автоматически!');
});

// ===== 4. ЛОГИКА НАСТРОЕК =====
const defaultContacts = {
    phoneMain: "+79226214535",
    phoneAdd: "+79677753473",
    address: "г. Оренбург,<br>ул. Братьев Башиловых, 9",
    maxLink: "https://max.ru/u/f9LHodD0cOJqVEyPuXk_Nz_fNTE24ton5Qwi4z__mgrRxpgrj1htF1a34sU",
    vkLink: "https://vk.ru/hsiye"
};
let contactsData = defaultContacts;

async function renderSettingsAdmin() {
    try {
        const { data } = await _supabase
            .from('settings')
            .select('value')
            .eq('key', 'contacts')
            .single();

        if (data && data.value) {
            try {
                const parsed = JSON.parse(data.value);
                if (parsed && typeof parsed === 'object') {
                    contactsData = { ...defaultContacts, ...parsed };
                }
            } catch (e) {
                console.warn('Ошибка чтения контактов из БД:', e);
            }
        }
    } catch (e) {
        console.warn('Ошибка загрузки настроек:', e);
    }

    const phoneMain = document.getElementById('settingPhoneMain');
    if (phoneMain) phoneMain.value = contactsData.phoneMain || '';

    const phoneAdd = document.getElementById('settingPhoneAdd');
    if (phoneAdd) phoneAdd.value = contactsData.phoneAdd || '';

    const address = document.getElementById('settingAddress');
    if (address) address.value = (contactsData.address || '').replace(/<br>/g, '\n');

    const maxLink = document.getElementById('settingMaxLink');
    if (maxLink) maxLink.value = contactsData.maxLink || '';

    const vkLink = document.getElementById('settingVkLink');
    if (vkLink) vkLink.value = contactsData.vkLink || '';
}

document.getElementById('savePasswordBtn').addEventListener('click', async () => {
    const newPass = document.getElementById('newPasswordInput').value.trim();
    if (newPass.length < 6) {
        alert('Пароль должен быть не менее 6 символов!');
        return;
    }
    const { data, error } = await _supabase.auth.updateUser({ password: newPass });
    if (error) {
        alert('Ошибка сохранения пароля: ' + error.message);
    } else {
        document.getElementById('newPasswordInput').value = '';
        alert('Пароль успешно изменен! Теперь используйте его для входа.');
    }
});

document.getElementById('saveContactsBtn').addEventListener('click', async () => {
    contactsData.phoneMain = document.getElementById('settingPhoneMain').value.trim();
    contactsData.phoneAdd = document.getElementById('settingPhoneAdd').value.trim();
    contactsData.address = document.getElementById('settingAddress').value.replace(/\n/g, '<br>');
    contactsData.maxLink = document.getElementById('settingMaxLink').value.trim();
    contactsData.vkLink = document.getElementById('settingVkLink').value.trim();

    const { error } = await _supabase.from('settings').upsert({
        key: 'contacts',
        value: JSON.stringify(contactsData)
    }, { onConflict: 'key' });

    if (error) {
        alert('Ошибка сохранения контактов: ' + error.message);
    } else {
        alert('Контакты успешно сохранены в базу! Теперь их видят все.');
    }
});

// ===== 5. ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК =====
document.addEventListener('DOMContentLoaded', () => {
    const navLinks = document.querySelectorAll('.admin-nav__link');
    const tabs = document.querySelectorAll('.admin-tab');
    const pageTitle = document.getElementById('pageTitle');
    const addCategoryBtn = document.getElementById('addCategoryBtn');
    const saveBarPrice = document.getElementById('saveBarPrice');

    renderPriceAdmin();
    renderSettingsAdmin();

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const tabId = link.getAttribute('data-tab');
            if (!tabId) return;

            e.preventDefault();

            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            tabs.forEach(t => t.style.display = 'none');

            const targetTab = document.getElementById('tab-' + tabId);
            if (targetTab) targetTab.style.display = 'block';

            const titles = {
                'price': 'Прайс-лист',
                'reviews': 'Отзывы',
                'settings': 'Настройки',
                'stats': 'Статистика'
            };

            if (pageTitle) pageTitle.textContent = titles[tabId] || 'Панель управления';

            if (addCategoryBtn) {
                addCategoryBtn.style.display = (tabId === 'price') ? 'inline-flex' : 'none';
            }
            if (saveBarPrice) {
                saveBarPrice.style.display = (tabId === 'price') ? 'flex' : 'none';
            }

            if (tabId === 'reviews') {
                renderReviewsAdmin();
            }
            if (tabId === 'stats') {
                renderStatsAdmin();
            }
        });
    });

    // ===== ОБРАБОТЧИК ПЕРЕКЛЮЧАТЕЛЯ ПЕРИОДОВ (7/30/90 дней) =====
    const periodBtns = document.querySelectorAll('.period-btn');
    periodBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            periodBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentPeriod = parseInt(btn.dataset.period);
            renderStatsAdmin();
        });
    });
});

// ===== ПРАВИЛЬНЫЙ ВЫХОД ИЗ СИСТЕМЫ =====
const logoutBtns = document.querySelectorAll(
    '.admin-nav__link--exit, .admin-sidebar__bottom .admin-btn--text'
);
logoutBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        await _supabase.auth.signOut();
        window.location.href = 'index.html';
    });
});

// ===== 6. УПРАВЛЕНИЕ ОТЗЫВАМИ =====
function escapeAdminHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function renderAdminStars(rating) {
    const r = Math.max(1, Math.min(5, Number(rating) || 5));
    let html = '<span style="color:#B08A5A; letter-spacing:1px;">';
    for (let i = 1; i <= 5; i++) {
        html += i <= r ? '★' : '☆';
    }
    html += '</span>';
    return html;
}

async function renderReviewsAdmin() {
    const container = document.getElementById('reviewsAdminList');
    if (!container) return;

    container.innerHTML = '<p style="padding: 20px; color: #666;">Загрузка отзывов...</p>';

    const { data: reviews, error } = await _supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p style="padding:20px; color:red;">Ошибка загрузки: ${error.message}</p>`;
        return;
    }

    if (!reviews || reviews.length === 0) {
        container.innerHTML = '<p style="padding:20px; color:#666;">Отзывов пока нет.</p>';
        return;
    }

    container.innerHTML = reviews.map(rev => {
        const date = new Date(rev.created_at).toLocaleString('ru-RU');
        return `
            <div class="admin-card review-admin-card" style="margin-bottom:16px;">
                <div class="admin-card__header" style="padding:16px 20px; gap:12px; flex-wrap:wrap;">
                    <div class="review-admin-meta">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <strong style="font-size:16px; color:var(--text);">${escapeAdminHTML(rev.name)}</strong>
                            ${renderAdminStars(rev.rating)}
                        </div>
                        <span style="font-size:13px; color:var(--text-muted);">${date}</span>
                    </div>
                    <div class="review-admin-actions">
                        <label class="review-admin-verified">
                            <input type="checkbox" ${rev.verified ? 'checked' : ''}
                                   onchange="toggleReviewVerified('${rev.id}', this.checked)">
                            Проверенный
                        </label>
                        <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteReview('${rev.id}', ${rev.photo_url ? `'${rev.photo_url}'` : 'null'})">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="admin-card__body" style="padding:16px 20px;">
                    <p style="white-space:pre-wrap; word-break:break-word; margin:0 0 14px; color:var(--text); line-height:1.6;">
                        ${escapeAdminHTML(rev.text)}
                    </p>
                    ${rev.photo_url ? `
    <div style="margin-bottom:14px;">
        <a href="${rev.photo_url}" target="_blank" rel="noopener" style="display:inline-block;">
            <img src="${rev.photo_url}" alt="Фото клиента" style="max-height:160px; border-radius:10px; border:1px solid var(--border); display:block;">
        </a>
    </div>
` : ''}
                    <label style="display:block; font-size:13px; font-weight:600; margin-bottom:6px; color:var(--text-muted);">
                        Ответ администратора (показывается под отзывом на сайте)
                    </label>
                    <textarea id="reply-${rev.id}" class="admin-input review-admin-reply"
                              rows="2"
                              style="background:var(--bg-soft); border:1px solid var(--border);">${escapeAdminHTML(rev.admin_reply || '')}</textarea>
                    <button class="admin-btn admin-btn--primary" style="margin-top:8px; padding:8px 12px;"
                            onclick="saveReviewReply('${rev.id}')">Сохранить ответ</button>
                </div>
            </div>
        `;
    }).join('');
}

window.deleteReview = async (id, photoUrl) => {
    if (!confirm('Удалить этот отзыв навсегда?')) return;

    // Если к отзыву было прикреплено фото — удаляем и файл из облака
    if (photoUrl) {
        try {
            const marker = '/review-photos/';
            const idx = photoUrl.indexOf(marker);
            if (idx !== -1) {
                const filePath = photoUrl.slice(idx + marker.length);
                await _supabase.storage.from('review-photos').remove([filePath]);
            }
        } catch (e) {
            console.warn('Не удалось удалить файл фото:', e);
            // не прерываем удаление отзыва из-за этого
        }
    }

    const { error } = await _supabase.from('reviews').delete().eq('id', id);
    if (error) alert('Ошибка удаления: ' + error.message);
    else renderReviewsAdmin();
};

window.saveReviewReply = async (id) => {
    const textarea = document.getElementById('reply-' + id);
    if (!textarea) return;
    const { error } = await _supabase
        .from('reviews')
        .update({ admin_reply: textarea.value.trim() })
        .eq('id', id);
    if (error) alert('Ошибка сохранения ответа: ' + error.message);
    else alert('Ответ сохранён. Он появится на сайте под отзывом.');
};

window.toggleReviewVerified = async (id, checked) => {
    const { error } = await _supabase
        .from('reviews')
        .update({ verified: checked })
        .eq('id', id);
    if (error) alert('Ошибка сохранения: ' + error.message);
};

// ===== СТАТИСТИКА ПОСЕЩЕНИЙ (УМНАЯ ВЕРСИЯ) =====
let visitsChart = null;
let currentPeriod = 7;

async function renderStatsAdmin() {
    try {
        // Получаем ВСЕ посещения
        const { data: allVisits, error } = await _supabase
            .from('visits')
            .select('visited_at, page, referrer, visitor_id, is_new')
            .order('visited_at', { ascending: false });
        
        if (error) {
            console.error('Ошибка загрузки статистики:', error);
            return;
        }
        
        if (!allVisits || allVisits.length === 0) {
            showEmptyStats();
            return;
        }
        
        // ===== СЧИТАЕМ ПЕРИОДЫ =====
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterdayStart = new Date(todayStart);
        yesterdayStart.setDate(yesterdayStart.getDate() - 1);
        const weekAgo = new Date(todayStart);
        weekAgo.setDate(weekAgo.getDate() - 7);
        const monthAgo = new Date(todayStart);
        monthAgo.setDate(monthAgo.getDate() - 30);
        const prevWeekStart = new Date(todayStart);
        prevWeekStart.setDate(prevWeekStart.getDate() - 14);
        const prevMonthStart = new Date(todayStart);
        prevMonthStart.setDate(prevMonthStart.getDate() - 60);
        
        // Счётчики для СЕССИЙ (все записи)
        let today = 0, yesterday = 0, week = 0, month = 0, prevWeek = 0, prevMonth = 0;
        
        // Счётчики для УНИКАЛЬНЫХ посетителей (по visitor_id)
        const uniqueVisitorsMonth = new Set();
        const uniqueVisitorsPrevMonth = new Set();
        const newVisitorsMonth = new Set();
        const returningVisitorsMonth = new Set();
        
        allVisits.forEach(v => {
            const d = new Date(v.visited_at);
            
            // Сессии по периодам
            if (d >= todayStart) today++;
            if (d >= yesterdayStart && d < todayStart) yesterday++;
            if (d >= weekAgo) week++;
            if (d >= monthAgo) month++;
            if (d >= prevWeekStart && d < weekAgo) prevWeek++;
            if (d >= prevMonthStart && d < monthAgo) prevMonth++;
            
            // Уникальные посетители (собираем ID в Set — он сам убирает дубли)
            if (v.visitor_id) {
                if (d >= monthAgo) uniqueVisitorsMonth.add(v.visitor_id);
                if (d >= prevMonthStart && d < monthAgo) uniqueVisitorsPrevMonth.add(v.visitor_id);
                
                // Новые vs вернувшиеся (только за последние 30 дней)
                if (d >= monthAgo) {
                    if (v.is_new) {
                        newVisitorsMonth.add(v.visitor_id);
                    } else {
                        returningVisitorsMonth.add(v.visitor_id);
                    }
                }
            }
        });
        
        // ===== ВЫВОДИМ В КАРТОЧКИ =====
        updateStatCard('statToday', today, yesterday, 'дн');
        updateStatCard('statWeek', week, prevWeek, 'нед');
        updateStatCard('statMonth', month, prevMonth, 'мес');
        
        // Среднее в день за последние 30 дней
        const avgDay = month > 0 ? (month / 30).toFixed(1) : '0';
        document.getElementById('statAvgDay').textContent = avgDay;
        
        // Новые и вернувшиеся (уникальные посетители, не сессии!)
        const newCount = newVisitorsMonth.size;
        const returningCount = [...returningVisitorsMonth].filter(id => !newVisitorsMonth.has(id)).length;
        document.getElementById('statNew').textContent = newCount;
        document.getElementById('statReturning').textContent = returningCount;
        
        // ===== ГРАФИК И АНАЛИТИКА =====
        renderVisitsChart(allVisits, currentPeriod);
        renderTopPages(allVisits);
        renderTrafficSources(allVisits);
        renderWeekdaysChart(allVisits);
        
    } catch (err) {
        console.error('Ошибка статистики:', err);
    }
}

function updateStatCard(elementId, current, previous, periodLabel) {
    const valueEl = document.getElementById(elementId);
    const trendEl = document.getElementById('trend' + elementId.replace('stat', ''));
    
    if (!valueEl) return;
    valueEl.textContent = current;
    
    if (!trendEl || previous === 0) {
        if (trendEl) trendEl.innerHTML = '<span class="stat-card__trend--neutral">—</span>';
        return;
    }
    
    const change = ((current - previous) / previous) * 100;
    const isUp = change > 0;
    const isDown = change < 0;
    const changePercent = Math.abs(change).toFixed(0);
    
    if (isUp) {
        trendEl.innerHTML = `<span class="stat-card__trend--up">↑ ${changePercent}% за ${periodLabel}</span>`;
    } else if (isDown) {
        trendEl.innerHTML = `<span class="stat-card__trend--down">↓ ${changePercent}% за ${periodLabel}</span>`;
    } else {
        trendEl.innerHTML = '<span class="stat-card__trend--neutral">— без изменений</span>';
    }
}

function showEmptyStats() {
    document.getElementById('statToday').textContent = '0';
    document.getElementById('statWeek').textContent = '0';
    document.getElementById('statMonth').textContent = '0';
    document.getElementById('statAvgDay').textContent = '0';
    document.getElementById('statNew').textContent = '0';
    document.getElementById('statReturning').textContent = '0';
    document.getElementById('trendToday').innerHTML = '';
    document.getElementById('trendWeek').innerHTML = '';
    document.getElementById('trendMonth').innerHTML = '';
    
    document.getElementById('topPagesList').innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
    document.getElementById('trafficSourcesList').innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
    document.getElementById('weekdaysChart').innerHTML = '<p style="color: var(--text-soft); text-align: center;">Данных пока нет</p>';
}

function renderVisitsChart(allVisits, days = 30) {
    const daysData = {};
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().split('T')[0];
        daysData[key] = 0;
    }

    allVisits.forEach(v => {
        const key = new Date(v.visited_at).toISOString().split('T')[0];
        if (key in daysData) {
            daysData[key]++;
        }
    });

    const labels = Object.keys(daysData).map(date => {
        const d = new Date(date);
        return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    });
    const values = Object.values(daysData);

    const ctx = document.getElementById('visitsChart');
    if (!ctx) return;

    if (visitsChart) {
        visitsChart.destroy();
    }

    visitsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Посещения',
                data: values,
                borderColor: '#6B2F3C',
                backgroundColor: 'rgba(107, 47, 60, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.3,
                pointBackgroundColor: '#6B2F3C',
                pointRadius: 3,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1F2428',
                    titleColor: '#F7F3EC',
                    bodyColor: '#F7F3EC',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: (ctx) => `Посещений: ${ctx.parsed.y}`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1,
                        color: '#5B5F63',
                        precision: 0
                    },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                x: {
                    ticks: {
                        color: '#5B5F63',
                        maxRotation: 45,
                        minRotation: 0
                    },
                    grid: { display: false }
                }
            }
        }
    });
}

function renderTopPages(allVisits) {
    const container = document.getElementById('topPagesList');
    if (!container) return;

    const pageCounts = {};
    allVisits.forEach(v => {
        const page = v.page || 'index';
        pageCounts[page] = (pageCounts[page] || 0) + 1;
    });

    const sorted = Object.entries(pageCounts).sort((a, b) => b[1] - a[1]);
    const total = allVisits.length;
    const maxCount = sorted[0]?.[1] || 1;

    const pageNames = {
        'index': 'Главная',
        'reviews': 'Отзывы',
        'privacy': 'Политика'
    };

    container.innerHTML = sorted.map(([page, count]) => {
        const percent = Math.round((count / total) * 100);
        const barWidth = Math.round((count / maxCount) * 100);
        const name = pageNames[page] || page;

        return `
            <div class="analytics-item">
                <div class="analytics-item__top">
                    <span class="analytics-item__label">${name}</span>
                    <span class="analytics-item__value">${count} (${percent}%)</span>
                </div>
                <div class="analytics-bar__track">
                    <div class="analytics-bar__fill" style="width: ${barWidth}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderTrafficSources(allVisits) {
    const container = document.getElementById('trafficSourcesList');
    if (!container) return;

    const sources = {
        'Напрямую': 0,
        'Поиск': 0,
        'VK': 0,
        'MAX': 0,
        'Telegram': 0,
        'Другое': 0
    };

    allVisits.forEach(v => {
        const ref = (v.referrer || '').toLowerCase();
        if (ref.includes('vk.') || ref.includes('vk.com')) {
    sources['VK']++;
} else if (ref.includes('max') || ref.includes('max.ru')) {
    sources['MAX']++;
} else if (ref.includes('telegram') || ref.includes('t.me')) {
    sources['Telegram']++;
} else if (ref.includes('google') || ref.includes('yandex') || ref.includes('яндекс')) {
    sources['Поиск']++;
} else if (ref) {
    sources['Другое']++;
} else {
    sources['Напрямую']++;
}
    });

    const sorted = Object.entries(sources).sort((a, b) => b[1] - a[1]);
    const total = allVisits.length;
    const maxCount = sorted[0]?.[1] || 1;

    container.innerHTML = sorted.map(([source, count]) => {
        const percent = Math.round((count / total) * 100);
        const barWidth = Math.round((count / maxCount) * 100);

        return `
            <div class="analytics-item">
                <div class="analytics-item__top">
                    <span class="analytics-item__label">${source}</span>
                    <span class="analytics-item__value">${count} (${percent}%)</span>
                </div>
                <div class="analytics-bar__track">
                    <div class="analytics-bar__fill" style="width: ${barWidth}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderWeekdaysChart(allVisits) {
    const container = document.getElementById('weekdaysChart');
    if (!container) return;

    const weekdays = [0, 0, 0, 0, 0, 0, 0];
    const weekdayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

    allVisits.forEach(v => {
        const day = new Date(v.visited_at).getDay();
        weekdays[day]++;
    });

    const maxCount = Math.max(...weekdays) || 1;

    container.innerHTML = `
        <div class="weekdays-chart">
            ${weekdays.map((count, index) => {
                const height = Math.round((count / maxCount) * 100);
                return `
                    <div class="weekday-item">
                        <div class="weekday-bar" style="height: ${height}%" data-value="${count}"></div>
                        <div class="weekday-label">${weekdayNames[index]}</div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}