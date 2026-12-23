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
    const dateInput = document.getElementById('requestDate');
    const customTimeField = document.getElementById('requestCustomTimeField');
    const customTimeInput = document.getElementById('requestCustomTime');
    const messageInput = document.getElementById('requestMessage');
    const websiteInput = document.getElementById('requestWebsite');
    const agreeInput = document.getElementById('requestAgree');
    const leadEl = document.getElementById('requestLead');

    const RATE_KEY = 'atelier_request_times';
    const MIN_INTERVAL_MS = 60 * 1000;
    const MAX_PER_HOUR = 3;

    // Звонки ежедневно с 11:00 до 21:00 (по Оренбургу, UTC+5)
    const CALL_START_HOUR = 11;
    const CALL_END_HOUR = 21;
    const MAX_DAYS_AHEAD = 60;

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

    function formatDateISO(year, month, day) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    function addDaysOrenburg(now, days) {
        const d = new Date(Date.UTC(now.year, now.month - 1, now.day + days));
        return formatDateISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }

    function formatRuDate(iso) {
        const [y, m, d] = String(iso || '').split('-');
        if (!y || !m || !d) return iso;
        return `${d}.${m}.${y}`;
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
        const times = getRateTimes().filter(t => now - t < 60 * 60 * 1000);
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
        const mode = document.querySelector('input[name="time_mode"]:checked')?.value || 'any';
        const isCustom = mode === 'custom';
        if (customTimeField) customTimeField.hidden = !isCustom;
        if (!isCustom && customTimeInput) customTimeInput.value = '';
    }

    function initDateConstraints() {
        if (!dateInput) return;
        const now = getOrenburgNow();
        const startOffset = now.hour >= CALL_END_HOUR ? 1 : 0; // после 21:00 — минимум завтра
        const minDate = addDaysOrenburg(now, startOffset);
        const maxDate = addDaysOrenburg(now, MAX_DAYS_AHEAD);

        dateInput.min = minDate;
        dateInput.max = maxDate;

        if (!dateInput.value || dateInput.value < minDate || dateInput.value > maxDate) {
            dateInput.value = minDate;
        }
    }

    function updateLead() {
        if (!leadEl) return;
        const now = getOrenburgNow();
        const offline = now.hour < CALL_START_HOUR || now.hour >= CALL_END_HOUR;

        if (offline) {
            leadEl.innerHTML =
                'Сейчас мы не звоним (принимаем звонки ежедневно с 11:00 до 21:00).<br>' +
                'Оставьте имя, телефон и выберите день — перезвоним в удобное для вас время.';
        } else {
            leadEl.innerHTML =
                'Сейчас мы на связи — можете просто позвонить: <a href="tel:8-922-621-45-35" style="color: var(--accent); font-weight: 600;">8-922-621-45-35</a>.<br>' +
                'Или оставьте заявку на выбранный день. Мастерская: ПН–СБ 11:00–17:00, ВС — выходной.';
        }
    }

    function resetForm() {
        form.reset();
        initDateConstraints();
        toggleCustomTime();
        showError('');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Отправить заявку';
        }
    }

    function getSuccessMessage(preferredTime) {
        const t = String(preferredTime || '').trim();
        if (t.includes('в течение дня')) {
            const datePart = t.split(',')[0];
            return `Перезвоним ${datePart} в течение дня (с 11:00 до 21:00).`;
        }
        if (t.includes(' в ')) {
            const [datePart, timePart] = t.split(' в ');
            return `Перезвоним ${datePart} в ${timePart}.`;
        }
        return `Перезвоним: ${t}.`;
    }

    // Инициализация при загрузке
    initDateConstraints();
    updateLead();
    toggleCustomTime();

    document.querySelectorAll('input[name="time_mode"]').forEach(radio => {
        radio.addEventListener('change', toggleCustomTime);
    });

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
            const dateVal = dateInput?.value || '';
            const timeMode = document.querySelector('input[name="time_mode"]:checked')?.value || 'any';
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
            if (!dateVal) {
                showError('Выберите дату звонка.');
                return;
            }
            if (dateInput.min && dateVal < dateInput.min) {
                showError('Выберите актуальную дату звонка.');
                return;
            }

            let preferred_time = '';
            const ruDate = formatRuDate(dateVal);

            if (timeMode === 'custom') {
                if (!customTime) {
                    showError('Укажите время звонка (с 11:00 до 21:00).');
                    customTimeInput?.focus();
                    return;
                }
                const [hh, mm] = customTime.split(':').map(Number);
                if (
                    Number.isNaN(hh) || Number.isNaN(mm) ||
                    hh < CALL_START_HOUR ||
                    hh > CALL_END_HOUR ||
                    (hh === CALL_END_HOUR && mm > 0)
                ) {
                    showError('Время звонка должно быть с 11:00 до 21:00.');
                    return;
                }

                const now = getOrenburgNow();
                const todayISO = formatDateISO(now.year, now.month, now.day);
                if (dateVal === todayISO) {
                    const nowMin = now.hour * 60 + now.minute;
                    const pickMin = hh * 60 + mm;
                    if (pickMin < nowMin) {
                        showError('На сегодня это время уже прошло — выберите другое время или день.');
                        return;
                    }
                }

                preferred_time = `${ruDate} в ${customTime}`;
            } else {
                preferred_time = `${ruDate}, в течение дня (11:00–21:00)`;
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

            const nowTs = Date.now();
            const times = getRateTimes().filter(t => nowTs - t < 60 * 60 * 1000);
            times.push(nowTs);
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