(() => {
    const SUPABASE_URL = 'https://euqmipsipjqckwvnwssg.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_LgXF6S5wYEJ-3pV2x6MdOw_HC04URfu';
    const client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    const form = document.getElementById('requestForm');
    const successBlock = document.getElementById('requestSuccess');
    const successTextEl = document.getElementById('requestSuccessText');
    const againBtn = document.getElementById('requestAgainBtn');
    const errorEl = document.getElementById('requestError');
    const submitBtn = document.getElementById('requestSubmitBtn');

    const nameInput = document.getElementById('requestName');
    const phoneInput = document.getElementById('requestPhone');
    const timeSelect = document.getElementById('requestTime');
    const customTimeField = document.getElementById('requestCustomTimeField');
    const customTimeInput = document.getElementById('requestCustomTime');
    const messageInput = document.getElementById('requestMessage');
    const websiteInput = document.getElementById('requestWebsite');
    const agreeInput = document.getElementById('requestAgree');

    const RATE_KEY = 'atelier_request_times';
    const MIN_INTERVAL_MS = 60 * 1000;      // 1 минута между заявками
    const MAX_PER_HOUR = 3;

    // Расписание (время Оренбурга, UTC+5)
    const CALL_START_HOUR = 11;             // с 11:00 отвечаем на звонки / открываемся
    const SHOP_END_HOUR = 17;               // до 17:00 мастерская открыта
    const CALL_END_HOUR = 21;               // до 21:00 можно звонить

    function getOrenburgNow() {
        const formatter = new Intl.DateTimeFormat('ru-RU', {
            timeZone: 'Asia/Yekaterinburg',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
        const parts = formatter.formatToParts(new Date()).reduce((acc, p) => {
            acc[p.type] = p.value;
            return acc;
        }, {});
        const rawHour = Number(parts.hour);
        return {
            year: Number(parts.year),
            month: Number(parts.month),
            day: Number(parts.day),
            hour: rawHour === 24 ? 0 : rawHour,
            minute: Number(parts.minute)
        };
    }

    function showError(msg) {
        if (!errorEl) return;
        errorEl.textContent = msg;
        errorEl.classList.toggle('active', Boolean(msg));
    }

    function getRateTimes() {
        try {
            const raw = JSON.parse(localStorage.getItem(RATE_KEY) || '[]');
            return Array.isArray(raw) ? raw.filter(t => typeof t === 'number') : [];
        } catch (e) {
            return [];
        }
    }

    function saveRateTimes(times) {
        try {
            localStorage.setItem(RATE_KEY, JSON.stringify(times));
        } catch (e) {}
    }

    function checkRateLimit() {
        const now = Date.now();
        const times = getRateTimes().filter(t => now - t < 60 * 60 * 1000); // за последний час
        if (times.length) {
            const last = Math.max(...times);
            if (now - last < MIN_INTERVAL_MS) {
                return 'Подождите минуту перед отправкой новой заявки.';
            }
        }
        if (times.length >= MAX_PER_HOUR) {
            return 'Слишком много заявок за короткое время. Попробуйте позже или позвоните нам.';
        }
        return null;
    }

    function normalizePhone(raw) {
        return String(raw || '').trim();
    }

    function isValidPhone(phone) {
        const cleaned = phone.replace(/[^\d+]/g, '');
        const digits = cleaned.replace(/\D/g, '');
        return /^[+\d][\d\s\-\(\)]{9,19}$/.test(phone) && digits.length >= 10 && digits.length <= 15;
    }

    function toggleCustomTime() {
        if (!timeSelect || !customTimeField) return;
        const isCustom = timeSelect.value === 'custom';
        customTimeField.hidden = !isCustom;
        if (!isCustom && customTimeInput) {
            customTimeInput.value = '';
        }
    }

    // Строит пункты селекта по реальному времени Оренбурга (UTC+5)
    function buildTimeOptions() {
        if (!timeSelect) return;

        const now = getOrenburgNow();
        const h = now.hour;

        // Собираем группы опций
        const groups = [];

        // 1. Базовая опция «Любое время»
        let anyLabel = 'Любое время (11:00–21:00)';
        if (h < CALL_START_HOUR) {
            anyLabel = 'Любое время (сегодня с 11:00)';
        } else if (h >= CALL_END_HOUR) {
            anyLabel = 'Любое время (завтра 11:00–21:00)';
        }
        const anyOption = { value: 'Любое время', label: anyLabel };

        // 2. «Сегодня» — только если сейчас до 21:00
        const todayOptions = [];
        if (h < CALL_START_HOUR) {
            // До 11:00: только «после открытия», никаких 15:00
            todayOptions.push({
                value: 'Сегодня после 11:00 (как откроемся)',
                label: 'Сегодня после 11:00 (как откроемся)'
            });
        } else if (h < SHOP_END_HOUR) {
            // 11:00–17:00
            if (h < CALL_END_HOUR - 1) {
                todayOptions.push({
                    value: 'Ближайшее время (в течение часа)',
                    label: 'Ближайшее время (в течение часа)'
                });
            }
            if (h < SHOP_END_HOUR) {
                todayOptions.push({
                    value: 'Сегодня вечером (17:00–21:00)',
                    label: 'Сегодня вечером (17:00–21:00)'
                });
            }
        } else if (h < CALL_END_HOUR) {
            // 17:00–21:00 (мастерская закрыта, но звоним)
            if (h < CALL_END_HOUR - 1) {
                todayOptions.push({
                    value: 'Ближайшее время (в течение часа)',
                    label: 'Ближайшее время (в течение часа)'
                });
            }
            todayOptions.push({
                value: 'Сегодня до 21:00',
                label: 'Сегодня до 21:00'
            });
        }
        // Если h >= 21 — todayOptions пустой, никаких «Сегодня»!

        // 3. «Завтра» — показываем всегда
        const tomorrowOptions = [
            { value: 'Завтра утром (11:00–13:00)', label: 'Завтра утром (11:00–13:00)' },
            { value: 'Завтра днём (13:00–17:00)', label: 'Завтра днём (13:00–17:00)' },
            { value: 'Завтра вечером (17:00–21:00)', label: 'Завтра вечером (17:00–21:00)' }
        ];

        // 4. «Своё время»
        const customOption = { value: 'custom', label: 'Указать своё время…' };

        // Формируем HTML селекта
        let html = `<option value="${anyOption.value}">${anyOption.label}</option>`;

        if (todayOptions.length) {
            html += `<optgroup label="Сегодня">` +
                todayOptions.map(o => `<option value="${o.value}">${o.label}</option>`).join('') +
                `</optgroup>`;
        }

        html += `<optgroup label="Завтра">` +
            tomorrowOptions.map(o => `<option value="${o.value}">${o.label}</option>`).join('') +
            `</optgroup>`;

        html += `<optgroup label="Другое">` +
            `<option value="${customOption.value}">${customOption.label}</option>` +
            `</optgroup>`;

        timeSelect.innerHTML = html;

        // Обновляем подсказку над формой по текущему времени
        const leadEl = document.getElementById('requestLead');
        if (leadEl) {
            if (h >= CALL_END_HOUR || h < CALL_START_HOUR) {
                leadEl.innerHTML =
                    'Сейчас мы не на связи (звоним ежедневно с 11:00 до 21:00).<br>' +
                    'Оставьте имя и телефон — перезвоним в течение дня или в удобное для вас время.';
            } else {
                leadEl.innerHTML =
                    'Сейчас мы на связи — можете просто позвонить: <a href="tel:8-922-621-45-35" style="color: var(--accent); font-weight: 600;">8-922-621-45-35</a>.<br>' +
                    'Или оставьте заявку — перезвоним в удобное для вас время (до 21:00).';
            }
        }

        toggleCustomTime();
    }

    if (timeSelect) {
        timeSelect.addEventListener('change', toggleCustomTime);
        buildTimeOptions(); // строим при загрузке страницы
    }

    function resetForm() {
        form.reset();
        buildTimeOptions(); // перестраиваем по актуальному времени
        showError('');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Отправить заявку';
        }
    }

        function getSuccessMessage(preferredTime) {
        const t = String(preferredTime || '').trim();

        if (!t || t.startsWith('Любое время')) {
            return 'Перезвоним на указанный номер в ближайшее рабочее время (ежедневно с 11:00 до 21:00).';
        }
        if (t === 'Ближайшее время (в течение часа)') {
            return 'Перезвоним на указанный номер в течении дня или в удобное вам время.';
        }
        if (t.startsWith('Своё время:')) {
            const custom = t.replace('Своё время:', '').trim();
            return `Вы указали время: ${custom}. Перезвоним в это время (в пределах графика 11:00–21:00).`;
        }
        if (t.startsWith('В другой день')) {
            return 'Перезвоним в другой день — уточним удобное время по телефону.';
        }
        // «Сегодня…», «Завтра…»
        return `Вы указали: ${t}. Перезвоним в это время (в пределах графика 11:00–21:00).`;
    }

    if (againBtn) {
        againBtn.addEventListener('click', () => {
            successBlock.hidden = true;
            form.hidden = false;
            resetForm();
            setTimeout(() => nameInput?.focus(), 50);
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            showError('');

            // honeypot
            if (websiteInput && websiteInput.value.trim() !== '') {
                return;
            }

            const name = (nameInput?.value || '').trim();
            const phone = normalizePhone(phoneInput?.value);
            let preferred_time = timeSelect?.value || 'Любое время';
            const customTime = (customTimeInput?.value || '').trim();
            const message = (messageInput?.value || '').trim();

            if (name.length < 2 || /\d/.test(name)) {
                showError('Укажите имя (минимум 2 буквы, без цифр).');
                return;
            }
            if (!isValidPhone(phone)) {
                showError('Укажите корректный телефон (не менее 10 цифр).');
                return;
            }
            if (preferred_time === 'custom') {
                if (customTime.length < 2) {
                    showError('Напишите удобное для звонка время (например: завтра в 14:30).');
                    customTimeInput?.focus();
                    return;
                }
                preferred_time = 'Своё время: ' + customTime;
            }
            if (!agreeInput || !agreeInput.checked) {
                showError('Необходимо согласие на обработку персональных данных.');
                return;
            }

            const rateErr = checkRateLimit();
            if (rateErr) {
                showError(rateErr);
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Отправка...';
            }

            let visitorId = null;
            try { visitorId = localStorage.getItem('atelier_visitor_id'); } catch (e) {}

            const { error } = await client
                .from('requests')
                .insert([{
                    name,
                    phone,
                    preferred_time,
                    message: message || null,
                    status: 'new',
                    visitor_id: visitorId
                }]);

            if (error) {
                console.error('Ошибка отправки заявки:', error);
                showError('Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам.');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Отправить заявку';
                }
                return;
            }

            // сохраняем время в rate limit
            const now = Date.now();
            const times = getRateTimes().filter(t => now - t < 60 * 60 * 1000);
            times.push(now);
            saveRateTimes(times);

            form.hidden = true;
            if (successTextEl) {
                successTextEl.textContent = getSuccessMessage(preferred_time);
            }
            if (successBlock) {
                successBlock.hidden = false;
                successBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            resetForm();
        });
    }
})();