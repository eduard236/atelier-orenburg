// ===== ПОДКЛЮЧЕНИЕ К SUPABASE =====
const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu'; 
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== ПРОВЕРКА: ПУСКАТЬ ЛИ В АДМИНКУ? =====
async function checkAdminAuth() {
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        // Если сессии нет (пользователь не вводил пароль) — выкидываем на главную
        window.location.href = 'index.html';
    }
}
checkAdminAuth(); // Запускаем проверку при загрузке страницы

// ===== 1. ЗАГРУЗКА И ОТРИСОВКА ПРАЙСА ИЗ SUPABASE =====
async function renderPriceAdmin() {
    const list = document.getElementById('categoriesList');
    if (!list) return;
    
    // --- НОВОЕ 1: Запоминаем, насколько страница была прокручена вниз ---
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

                // Сортируем услуги внутри каждой категории по их ID (по возрастанию)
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
                        <input type="text" class="admin-input admin-input--category-title" value="${cat.title}" onchange="updateCategoryName(${cat.id}, this.value)">
                        <div class="admin-card__actions">
                            <button class="admin-icon-btn admin-icon-btn--delete" onclick="deleteCategory(${cat.id})">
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
                        <button class="admin-btn admin-btn--text" style="margin-top: 16px;" onclick="addItem(${cat.id})">+ Добавить строку</button>
                    </div>
                </div>
            `;
            list.insertAdjacentHTML('beforeend', catHTML);
        });

        // --- НОВОЕ 2: Возвращаем страницу на то же место после загрузки ---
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
    if(confirm('Удалить категорию и все услуги в ней?')) { 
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

let contactsData = defaultContacts; // Пока берем дефолтные

async function renderSettingsAdmin() {
    // Загружаем контакты из базы данных
    const { data } = await _supabase.from('settings').select('value').eq('key', 'contacts').single();
    if (data && data.value) {
        contactsData = JSON.parse(data.value);
    }

    const phoneMain = document.getElementById('settingPhoneMain');
    if (phoneMain) phoneMain.value = contactsData.phoneMain;
    const phoneAdd = document.getElementById('settingPhoneAdd');
    if (phoneAdd) phoneAdd.value = contactsData.phoneAdd;
    const address = document.getElementById('settingAddress');
    if (address) address.value = contactsData.address.replace(/<br>/g, '\n');
    const maxLink = document.getElementById('settingMaxLink');
    if (maxLink) maxLink.value = contactsData.maxLink;
    const vkLink = document.getElementById('settingVkLink');
    if (vkLink) vkLink.value = contactsData.vkLink;
}

document.getElementById('savePasswordBtn').addEventListener('click', async () => {
    const newPass = document.getElementById('newPasswordInput').value.trim();
    
    // В Supabase пароль должен быть минимум 6 символов
    if (newPass.length < 6) {
        alert('Пароль должен быть не менее 6 символов!');
        return;
    }
    
    // Меняем пароль официально через систему безопасности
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
    
    // Сохраняем в базу данных Supabase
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
            
            // Если это кнопка Выйти (нет data-tab), разрешаем браузеру перейти по ссылке
            if (!tabId) return; 

            e.preventDefault();
            
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            tabs.forEach(t => t.style.display = 'none');
            
            const targetTab = document.getElementById('tab-' + tabId);
            if(targetTab) targetTab.style.display = 'block';

            const titles = {
                'price': 'Прайс-лист',
                'settings': 'Настройки'
            };
            if (pageTitle) pageTitle.textContent = titles[tabId] || 'Панель управления';

            if (addCategoryBtn) {
                addCategoryBtn.style.display = (tabId === 'price') ? 'inline-flex' : 'none';
            }
            if (saveBarPrice) {
                saveBarPrice.style.display = (tabId === 'price') ? 'flex' : 'none';
            }
        });
    });
});

// ===== ПРАВИЛЬНЫЙ ВЫХОД ИЗ СИСТЕМЫ =====
const logoutBtns = document.querySelectorAll('a[href="index.html"]');
logoutBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
        e.preventDefault(); // Останавливаем обычный переход
        await _supabase.auth.signOut(); // Говорим базе данных: "Забудь этого пользователя"
        window.location.href = 'index.html'; // Перекидываем на главную
    });
});