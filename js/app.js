(function (global) {
  'use strict';

  const T = global.DayGridTime;
  const store = global.DayGridStore.createStore();

  const MINUTES_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const DURATION_OPTIONS = [5, 10, 15, 20, 30, 45, 60, 90, 120];

  const ui = {
    stripOffset: 0,
    focusedHour: Math.floor(T.getNowMinutes() / 60),
    calMonthDate: null,
    dragPayload: null,
    popup: {
      open: false,
      mode: 'create', // 'create' | 'edit' | 'default-new' | 'default-edit'
      tab: 'new', // 'new' | 'unscheduled' | 'defaults'
      blockId: null,
      defaultId: null,
      unscheduledTaskId: null,
      hour: 16,
      minute: 0,
      durationMin: 30,
      category: 'business',
    },
  };

  // DOM References
  const el = {
    dateStrip: document.getElementById('date-strip'),
    prevWeekBtn: document.getElementById('prev-week-btn'),
    nextWeekBtn: document.getElementById('next-week-btn'),
    openCalendarBtn: document.getElementById('open-calendar-btn'),
    calendarBtnLabel: document.getElementById('calendar-btn-label'),
    todayBtn: document.getElementById('today-btn'),
    jumpNowBtn: document.getElementById('jump-now-btn'),
    liveClock: document.getElementById('live-clock'),
    toggle24hBtn: document.getElementById('toggle-24h-btn'),
    exportBtn: document.getElementById('export-btn'),
    importInput: document.getElementById('import-input'),

    sidebarHourEyebrow: document.getElementById('sidebar-hour-eyebrow'),
    sidebarHourTitle: document.getElementById('sidebar-hour-title'),
    sidebarAddHourBtn: document.getElementById('sidebar-add-hour-btn'),
    sidebarHourTasks: document.getElementById('sidebar-hour-tasks'),
    upNextWrap: document.getElementById('up-next-wrap'),

    quickAddForm: document.getElementById('quick-add-form'),
    quickTaskTitle: document.getElementById('quick-task-title'),
    quickTaskDuration: document.getElementById('quick-task-duration'),
    quickTaskCategory: document.getElementById('quick-task-category'),
    unscheduledCount: document.getElementById('unscheduled-count'),
    unscheduledList: document.getElementById('unscheduled-list'),
    defaultsList: document.getElementById('defaults-list'),
    applyAllDefaultsBtn: document.getElementById('apply-all-defaults-btn'),
    newDefaultBtn: document.getElementById('new-default-btn'),

    dayHeading: document.getElementById('day-heading'),
    dayStats: document.getElementById('day-stats'),
    toggleEarlyBtn: document.getElementById('toggle-early-btn'),
    clearDayBtn: document.getElementById('clear-day-btn'),
    hoursContainer: document.getElementById('hours-container'),

    calendarBackdrop: document.getElementById('calendar-backdrop'),
    calPrevMonth: document.getElementById('cal-prev-month'),
    calNextMonth: document.getElementById('cal-next-month'),
    calMonthTitle: document.getElementById('cal-month-title'),
    calGrid: document.getElementById('cal-grid'),

    slotBackdrop: document.getElementById('slot-backdrop'),
    slotPopupDate: document.getElementById('slot-popup-date'),
    slotPopupTitle: document.getElementById('slot-popup-title'),
    popupHourSteppers: document.getElementById('popup-hour-steppers'),
    popupPrevHour: document.getElementById('popup-prev-hour'),
    popupNextHour: document.getElementById('popup-next-hour'),
    closeSlotPopup: document.getElementById('close-slot-popup'),
    popupSourceTabs: document.getElementById('popup-source-tabs'),
    popupPickerPanel: document.getElementById('popup-picker-panel'),
    slotForm: document.getElementById('slot-form'),
    slotTitleInput: document.getElementById('slot-title-input'),
    popupHourSelectRow: document.getElementById('popup-hour-select-row'),
    slotHourSelect: document.getElementById('slot-hour-select'),
    pickFreeMinuteBtn: document.getElementById('pick-free-minute-btn'),
    minuteSubmenu: document.getElementById('minute-submenu'),
    customDurationInput: document.getElementById('custom-duration-input'),
    durationChips: document.getElementById('duration-chips'),
    categoryChips: document.getElementById('category-chips'),
    slotTimePreview: document.getElementById('slot-time-preview'),
    slotConflictBadge: document.getElementById('slot-conflict-badge'),
    saveDefaultRow: document.getElementById('save-default-row'),
    saveAsDefaultCheck: document.getElementById('save-as-default-check'),
    autoApplyRow: document.getElementById('auto-apply-row'),
    defaultAutoApplyCheck: document.getElementById('default-auto-apply-check'),
    editExtraActions: document.getElementById('edit-extra-actions'),
    cancelSlotBtn: document.getElementById('cancel-slot-btn'),
    saveSlotBtn: document.getElementById('save-slot-btn'),
  };

  function populateSelectOptions() {
    el.quickTaskCategory.innerHTML = store.CATEGORIES.map(
      (c) => `<option value="${c.id}">${c.label}</option>`
    ).join('');
  }

  function renderClock() {
    const state = store.getState();
    el.liveClock.textContent = T.formatMinutes(T.getNowMinutes(), state.use24h);
    el.toggle24hBtn.textContent = state.use24h ? '24h' : '12h';
  }

  function renderDateStrip() {
    const state = store.getState();
    const todayKey = T.getTodayKey();
    const anchor = T.addDays(state.selectedDate, ui.stripOffset);
    const keys = T.getWeekStripKeys(anchor, 7);

    const selParts = T.getDateCardParts(state.selectedDate);
    el.calendarBtnLabel.textContent = `${selParts.month} ${selParts.year}`;

    el.dateStrip.innerHTML = '';
    keys.forEach((key) => {
      const parts = T.getDateCardParts(key);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'date-pill';
      if (key === state.selectedDate) btn.classList.add('active');
      if (key === todayKey) btn.classList.add('is-today');

      const hasBlocks = store.getBlocksForDate(key).length > 0;
      btn.innerHTML = `
        <span class="date-pill-wd">${parts.weekday}</span>
        <span class="date-pill-num">${parts.day}</span>
        ${hasBlocks ? '<span class="date-pill-dot"></span>' : ''}
      `;
      btn.addEventListener('click', () => {
        ui.stripOffset = 0;
        store.setSelectedDate(key);
      });
      el.dateStrip.appendChild(btn);
    });
  }

  function renderActiveHourSidebar() {
    const state = store.getState();
    const dateKey = state.selectedDate;
    const isToday = dateKey === T.getTodayKey();
    const nowMin = T.getNowMinutes();
    const currentHour = Math.floor(nowMin / 60);
    const focusHour = ui.focusedHour;
    const hourStart = focusHour * 60;
    const hourEnd = hourStart + 60;
    const blocks = store.getBlocksForDate(dateKey);

    const isFocusNow = isToday && focusHour === currentHour;
    el.sidebarHourEyebrow.textContent = isFocusNow
      ? `Right Now · ${T.formatMinutes(nowMin, state.use24h)}`
      : `At Selected Hour`;
    el.sidebarHourTitle.textContent = `${T.formatHourLabel(focusHour, state.use24h)} – ${T.formatHourLabel((focusHour + 1) % 24, state.use24h)}`;

    const activeBlocks = blocks.filter(
      (b) => b.startMin < hourEnd && b.startMin + b.durationMin > hourStart
    );

    el.sidebarHourTasks.innerHTML = '';
    if (activeBlocks.length === 0) {
      el.sidebarHourTasks.innerHTML = `<div class="empty-state">Nothing scheduled at ${T.formatHourLabel(focusHour, state.use24h)}. Click + Assign or pick an hour tab.</div>`;
    } else {
      activeBlocks.forEach((blk) => {
        const cat = store.getCategory(blk.category);
        const card = document.createElement('div');
        card.className = 'sidebar-active-card';
        if (blk.done) card.classList.add('is-done');
        card.style.setProperty('--blk-color', cat.color);
        card.style.setProperty('--blk-bg', cat.soft);
        card.style.setProperty('--blk-border', cat.border);

        card.innerHTML = `
          <div class="sidebar-active-top">
            <div class="sidebar-active-left">
              <button type="button" class="block-check" title="Mark done" aria-label="Mark done">
                ${blk.done ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
              </button>
              <div>
                <div class="sidebar-active-title"></div>
                <div class="sidebar-active-meta">${T.formatTimeRange(blk.startMin, blk.durationMin, state.use24h)} · ${T.formatDuration(blk.durationMin)}</div>
              </div>
            </div>
            <button type="button" class="mini-action-btn edit-btn">Edit</button>
          </div>
          <div class="sidebar-active-controls">
            <span class="cat-pill-tag">${cat.label}</span>
            <div class="nudge-group">
              <button type="button" class="nudge-btn nudge-back" title="Move 15m earlier">-15m</button>
              <button type="button" class="nudge-btn nudge-fwd" title="Move 15m later">+15m</button>
            </div>
          </div>
        `;

        card.querySelector('.sidebar-active-title').textContent = blk.title;

        card.querySelector('.block-check').addEventListener('click', () => {
          store.updateBlock(dateKey, blk.id, { done: !blk.done });
        });
        card.querySelector('.edit-btn').addEventListener('click', () => {
          openEditBlockPopup(blk);
        });
        card.querySelector('.nudge-back').addEventListener('click', () => {
          store.updateBlock(dateKey, blk.id, { startMin: Math.max(0, blk.startMin - 15) });
        });
        card.querySelector('.nudge-fwd').addEventListener('click', () => {
          store.updateBlock(dateKey, blk.id, { startMin: Math.min(1435, blk.startMin + 15) });
        });

        el.sidebarHourTasks.appendChild(card);
      });
    }

    // Up Next Today
    const upcoming = blocks
      .filter((b) => b.startMin >= hourEnd && !b.done)
      .slice(0, 3);
    el.upNextWrap.innerHTML = '';
    if (upcoming.length > 0) {
      const heading = document.createElement('div');
      heading.className = 'up-next-heading';
      heading.textContent = 'Later This Day';
      el.upNextWrap.appendChild(heading);

      upcoming.forEach((blk) => {
        const cat = store.getCategory(blk.category);
        const row = document.createElement('div');
        row.className = 'up-next-row';
        row.innerHTML = `
          <div class="up-next-title">
            <span class="cat-dot" style="background:${cat.color};margin-top:0"></span>
            <span></span>
          </div>
          <span class="tabular" style="color:var(--ink-muted)">${T.formatMinutes(blk.startMin, state.use24h)}</span>
        `;
        row.querySelector('.up-next-title span:last-child').textContent = blk.title;
        row.addEventListener('click', () => {
          ui.focusedHour = Math.floor(blk.startMin / 60);
          renderAll();
        });
        el.upNextWrap.appendChild(row);
      });
    }
  }

  function renderSidebar() {
    renderActiveHourSidebar();

    const state = store.getState();
    el.unscheduledCount.textContent = String(state.unscheduled.length);

    el.unscheduledList.innerHTML = '';
    if (state.unscheduled.length === 0) {
      el.unscheduledList.innerHTML = '<div class="empty-state">No unscheduled tasks. Add one above.</div>';
    } else {
      state.unscheduled.forEach((task) => {
        const cat = store.getCategory(task.category);
        const card = document.createElement('div');
        card.className = 'sidebar-card';
        card.draggable = true;
        card.innerHTML = `
          <div class="sidebar-card-main">
            <span class="cat-dot" style="background:${cat.color}"></span>
            <div class="sidebar-card-text">
              <div class="sidebar-card-title"></div>
              <div class="sidebar-card-meta">${T.formatDuration(task.durationMin)} · ${cat.label}</div>
            </div>
          </div>
          <div class="sidebar-card-actions">
            <button type="button" class="mini-action-btn assign-btn" title="Assign to a time slot">Assign</button>
            <button type="button" class="mini-action-btn del" title="Remove task">×</button>
          </div>
        `;
        card.querySelector('.sidebar-card-title').textContent = task.title;

        card.addEventListener('dragstart', (e) => {
          ui.dragPayload = { type: 'unscheduled', taskId: task.id };
          e.dataTransfer.effectAllowed = 'move';
        });

        card.querySelector('.assign-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          const suggestedStart = store.findNextOpenSlotAfterNow(state.selectedDate, task.durationMin);
          const hour = Math.floor(suggestedStart / 60);
          const minute = suggestedStart % 60;
          ui.focusedHour = hour;
          openSlotPopup({
            mode: 'create',
            tab: 'new',
            hour,
            minute,
            durationMin: task.durationMin,
            category: task.category,
            title: task.title,
            unscheduledTaskId: task.id,
          });
        });

        card.querySelector('.del').addEventListener('click', (e) => {
          e.stopPropagation();
          store.removeUnscheduledTask(task.id);
        });

        el.unscheduledList.appendChild(card);
      });
    }

    // Daily Defaults
    el.defaultsList.innerHTML = '';
    if (state.defaults.length === 0) {
      el.defaultsList.innerHTML = '<div class="empty-state">No daily defaults yet.</div>';
    } else {
      state.defaults.forEach((def) => {
        const cat = store.getCategory(def.category);
        const card = document.createElement('div');
        card.className = 'sidebar-card default-card';
        card.innerHTML = `
          <div class="sidebar-card-main">
            <span class="cat-dot" style="background:${cat.color}"></span>
            <div class="sidebar-card-text">
              <div class="sidebar-card-title"></div>
              <div class="sidebar-card-meta">${T.formatMinutes(def.startMin, state.use24h)} · ${T.formatDuration(def.durationMin)}${def.autoApply ? ' · Auto' : ''}</div>
            </div>
          </div>
          <div class="sidebar-card-actions">
            <button type="button" class="mini-action-btn apply-btn" title="Add to selected date">+ Day</button>
          </div>
        `;
        card.querySelector('.sidebar-card-title').textContent = def.title;

        card.addEventListener('click', () => {
          openSlotPopup({
            mode: 'default-edit',
            defaultId: def.id,
            hour: Math.floor(def.startMin / 60),
            minute: def.startMin % 60,
            durationMin: def.durationMin,
            category: def.category,
            title: def.title,
            autoApply: def.autoApply,
          });
        });

        card.querySelector('.apply-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          store.applyDefaultToDate(state.selectedDate, def.id);
        });

        el.defaultsList.appendChild(card);
      });
    }
  }

  function renderTimeline() {
    const state = store.getState();
    const dateKey = state.selectedDate;
    const isToday = dateKey === T.getTodayKey();
    const nowMin = T.getNowMinutes();
    const currentHour = Math.floor(nowMin / 60);
    const blocks = store.getBlocksForDate(dateKey);

    el.dayHeading.textContent = T.formatDateHeading(dateKey);
    el.toggleEarlyBtn.textContent = state.showEarlyHours ? 'Hide 12–5 AM' : 'Show 12–5 AM';

    const totalScheduledMin = blocks.reduce((sum, b) => sum + b.durationMin, 0);
    const doneCount = blocks.filter((b) => b.done).length;
    const remainingDayMin = isToday ? Math.max(0, 24 * 60 - nowMin) : 16 * 60;
    const remainingScheduled = isToday
      ? blocks.reduce((sum, b) => {
          const end = b.startMin + b.durationMin;
          if (end <= nowMin) return sum;
          return sum + (end - Math.max(nowMin, b.startMin));
        }, 0)
      : totalScheduledMin;

    const freeMin = Math.max(0, remainingDayMin - remainingScheduled);
    el.dayStats.textContent = isToday
      ? `Scheduled: ${T.formatDuration(totalScheduledMin)} (${doneCount}/${blocks.length} done) · Free rest of day: ${T.formatDuration(freeMin)}`
      : `Scheduled: ${T.formatDuration(totalScheduledMin)} (${doneCount}/${blocks.length} done)`;

    const startHour = state.showEarlyHours ? 0 : 6;
    el.hoursContainer.innerHTML = '';

    for (let hour = startHour; hour < 24; hour++) {
      const hourStart = hour * 60;
      const isNowHour = isToday && hour === currentHour;
      const isPastHour = isToday && hour < currentHour;
      const isSelectedHour = hour === ui.focusedHour;

      const tab = document.createElement('div');
      tab.className = 'hour-tab';
      tab.dataset.hour = String(hour);
      if (isNowHour) tab.classList.add('is-now');
      if (isPastHour) tab.classList.add('is-past');
      if (isSelectedHour) tab.classList.add('is-selected');

      const head = document.createElement('div');
      head.className = 'hour-tab-head';
      head.innerHTML = `
        <div class="hour-tab-time-wrap">
          <span class="hour-tab-label">${T.formatHourLabel(hour, state.use24h)}</span>
          ${isNowHour ? '<span class="hour-now-badge">Now</span>' : ''}
        </div>
        <div class="hour-tab-actions">
          <button type="button" class="hour-add-chip">+ Add</button>
        </div>
      `;

      const body = document.createElement('div');
      body.className = 'hour-tab-body';

      const startingHere = blocks.filter((b) => Math.floor(b.startMin / 60) === hour);
      const continuingHere = blocks.filter(
        (b) => b.startMin < hourStart && b.startMin + b.durationMin > hourStart
      );

      if (startingHere.length === 0 && continuingHere.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'hour-tab-empty';
        empty.textContent = 'Click to assign';
        body.appendChild(empty);
      } else {
        continuingHere.forEach((blk) => {
          const cat = store.getCategory(blk.category);
          const pill = document.createElement('div');
          pill.className = 'tab-cont-pill';
          pill.style.setProperty('--blk-bg', cat.soft);
          pill.style.setProperty('--blk-border', cat.border);
          pill.textContent = `↳ ${blk.title} (until ${T.formatMinutes(blk.startMin + blk.durationMin, state.use24h)})`;
          pill.addEventListener('click', (e) => {
            e.stopPropagation();
            ui.focusedHour = hour;
            renderAll();
            openEditBlockPopup(blk);
          });
          body.appendChild(pill);
        });

        startingHere.forEach((blk) => {
          body.appendChild(createHourTabPill(blk, dateKey, state.use24h, hour));
        });
      }

      tab.appendChild(head);
      tab.appendChild(body);

      head.querySelector('.hour-add-chip').addEventListener('click', (e) => {
        e.stopPropagation();
        ui.focusedHour = hour;
        renderActiveHourSidebar();
        openCreateForHour(hour);
      });

      // Clicking the hour tab selects it in the sidebar and opens the assignment popup
      tab.addEventListener('click', () => {
        ui.focusedHour = hour;
        renderAll();
        openCreateForHour(hour);
      });

      // Drag & drop support onto any 3-column hour tab
      tab.addEventListener('dragover', (e) => {
        e.preventDefault();
        tab.classList.add('drag-over');
      });
      tab.addEventListener('dragleave', () => {
        tab.classList.remove('drag-over');
      });
      tab.addEventListener('drop', (e) => {
        e.preventDefault();
        tab.classList.remove('drag-over');
        if (!ui.dragPayload) return;
        const suggestedMin = store.findSuggestedMinuteInHour(dateKey, hour);
        const startMin = hour * 60 + suggestedMin;
        ui.focusedHour = hour;
        if (ui.dragPayload.type === 'unscheduled') {
          store.scheduleUnscheduledTask(dateKey, ui.dragPayload.taskId, startMin);
        } else if (ui.dragPayload.type === 'block') {
          const origMin = ui.dragPayload.origMinute || 0;
          store.updateBlock(dateKey, ui.dragPayload.blockId, {
            startMin: hour * 60 + origMin,
          });
        }
        ui.dragPayload = null;
      });

      el.hoursContainer.appendChild(tab);
    }
  }

  function createHourTabPill(blk, dateKey, use24h, hour) {
    const cat = store.getCategory(blk.category);
    const pill = document.createElement('div');
    pill.className = 'tab-task-pill';
    pill.draggable = true;
    if (blk.done) pill.classList.add('is-done');
    pill.style.setProperty('--blk-color', cat.color);
    pill.style.setProperty('--blk-bg', cat.soft);
    pill.style.setProperty('--blk-border', cat.border);

    pill.innerHTML = `
      <div class="tab-task-left">
        <button type="button" class="block-check" title="Mark done" aria-label="Mark done">
          ${blk.done ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
        </button>
        <span class="tab-task-title"></span>
      </div>
      <span class="tab-task-time">${T.formatTimeRange(blk.startMin, blk.durationMin, use24h)}</span>
    `;

    pill.querySelector('.tab-task-title').textContent = blk.title;

    pill.addEventListener('dragstart', (e) => {
      e.stopPropagation();
      ui.dragPayload = {
        type: 'block',
        blockId: blk.id,
        origMinute: blk.startMin % 60,
      };
      e.dataTransfer.effectAllowed = 'move';
    });

    pill.querySelector('.block-check').addEventListener('click', (e) => {
      e.stopPropagation();
      ui.focusedHour = hour;
      store.updateBlock(dateKey, blk.id, { done: !blk.done });
    });

    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      ui.focusedHour = hour;
      renderAll();
      openEditBlockPopup(blk);
    });

    return pill;
  }

  // Popup Handling
  function openCreateForHour(hour) {
    const state = store.getState();
    const suggestedMinute = store.findSuggestedMinuteInHour(state.selectedDate, hour);
    openSlotPopup({
      mode: 'create',
      tab: 'new',
      hour,
      minute: suggestedMinute,
      durationMin: 30,
      category: 'business',
      title: '',
      unscheduledTaskId: null,
    });
  }

  function openEditBlockPopup(blk) {
    openSlotPopup({
      mode: 'edit',
      blockId: blk.id,
      hour: Math.floor(blk.startMin / 60),
      minute: blk.startMin % 60,
      durationMin: blk.durationMin,
      category: blk.category,
      title: blk.title,
    });
  }

  function openSlotPopup(opts) {
    ui.popup = Object.assign(
      {
        open: true,
        mode: 'create',
        tab: 'new',
        blockId: null,
        defaultId: null,
        unscheduledTaskId: null,
        hour: 16,
        minute: 0,
        durationMin: 30,
        category: 'business',
      },
      opts
    );

    el.slotTitleInput.value = opts.title || '';
    el.saveAsDefaultCheck.checked = false;
    el.defaultAutoApplyCheck.checked = opts.autoApply !== false;

    populateHourSelect();
    renderPopupState();
    el.slotBackdrop.classList.remove('hidden');

    setTimeout(() => {
      el.slotTitleInput.focus();
      if (opts.title) el.slotTitleInput.select();
    }, 10);
  }

  function closeSlotPopup() {
    ui.popup.open = false;
    el.slotBackdrop.classList.add('hidden');
  }

  function populateHourSelect() {
    const use24h = store.getState().use24h;
    el.slotHourSelect.innerHTML = '';
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement('option');
      opt.value = String(h);
      opt.textContent = T.formatHourLabel(h, use24h);
      el.slotHourSelect.appendChild(opt);
    }
    el.slotHourSelect.value = String(ui.popup.hour);
  }

  function renderPopupState() {
    const state = store.getState();
    const p = ui.popup;
    const isCreate = p.mode === 'create';
    const isEdit = p.mode === 'edit';
    const isDefault = p.mode === 'default-new' || p.mode === 'default-edit';

    el.slotPopupDate.textContent = isDefault ? 'Recurring Daily Default' : T.formatDateHeading(state.selectedDate);
    if (isCreate) {
      el.slotPopupTitle.textContent = `Assign to ${T.formatHourLabel(p.hour, state.use24h)}`;
      el.saveSlotBtn.textContent = 'Assign Slot';
    } else if (isEdit) {
      el.slotPopupTitle.textContent = 'Edit Time Slot';
      el.saveSlotBtn.textContent = 'Save Changes';
    } else if (p.mode === 'default-new') {
      el.slotPopupTitle.textContent = 'New Daily Default';
      el.saveSlotBtn.textContent = 'Save Default';
    } else {
      el.slotPopupTitle.textContent = 'Edit Daily Default';
      el.saveSlotBtn.textContent = 'Update Default';
    }

    el.popupSourceTabs.classList.toggle('hidden', !isCreate);
    el.popupHourSteppers.classList.toggle('hidden', isDefault);
    el.popupHourSelectRow.classList.toggle('hidden', isCreate);
    el.saveDefaultRow.classList.toggle('hidden', isDefault);
    el.autoApplyRow.classList.toggle('hidden', !isDefault);
    el.slotHourSelect.value = String(p.hour);

    if (isCreate) {
      el.popupSourceTabs.querySelectorAll('.seg-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === p.tab);
      });
      renderPopupPickerPanel();
    } else {
      el.popupPickerPanel.classList.add('hidden');
    }

    renderMinuteSubmenu();
    renderDurationChips();
    renderCategoryChips();
    renderSlotPreview();
    renderEditExtraActions();
  }

  function renderPopupPickerPanel() {
    const state = store.getState();
    const p = ui.popup;

    if (p.tab === 'new') {
      el.popupPickerPanel.classList.add('hidden');
      return;
    }

    el.popupPickerPanel.classList.remove('hidden');
    el.popupPickerPanel.innerHTML = '';

    if (p.tab === 'unscheduled') {
      if (state.unscheduled.length === 0) {
        el.popupPickerPanel.innerHTML = '<div class="empty-state">No unscheduled tasks available.</div>';
        return;
      }
      state.unscheduled.forEach((task) => {
        const cat = store.getCategory(task.category);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'picker-item-btn';
        btn.innerHTML = `
          <span><strong>${escapeHtml(task.title)}</strong> · ${cat.label}</span>
          <span class="tabular">${T.formatDuration(task.durationMin)}</span>
        `;
        btn.addEventListener('click', () => {
          el.slotTitleInput.value = task.title;
          p.durationMin = task.durationMin;
          p.category = task.category;
          p.unscheduledTaskId = task.id;
          p.tab = 'new';
          renderPopupState();
        });
        el.popupPickerPanel.appendChild(btn);
      });
    } else if (p.tab === 'defaults') {
      if (state.defaults.length === 0) {
        el.popupPickerPanel.innerHTML = '<div class="empty-state">No daily defaults saved yet.</div>';
        return;
      }
      state.defaults.forEach((def) => {
        const cat = store.getCategory(def.category);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'picker-item-btn';
        btn.innerHTML = `
          <span><strong>${escapeHtml(def.title)}</strong> · ${cat.label}</span>
          <span class="tabular">${T.formatMinutes(def.startMin, state.use24h)} (${T.formatDuration(def.durationMin)})</span>
        `;
        btn.addEventListener('click', () => {
          el.slotTitleInput.value = def.title;
          p.durationMin = def.durationMin;
          p.category = def.category;
          p.tab = 'new';
          renderPopupState();
        });
        el.popupPickerPanel.appendChild(btn);
      });
    }
  }

  function renderMinuteSubmenu() {
    const state = store.getState();
    const p = ui.popup;
    const hourStart = p.hour * 60;
    const blocks = store.getBlocksForDate(state.selectedDate).filter((b) => b.id !== p.blockId);

    el.minuteSubmenu.innerHTML = '';
    MINUTES_OPTIONS.forEach((min) => {
      const point = hourStart + min;
      const isBusy =
        p.mode !== 'default-new' &&
        p.mode !== 'default-edit' &&
        blocks.some((b) => point >= b.startMin && point < b.startMin + b.durationMin);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'min-chip';
      if (isBusy) btn.classList.add('is-busy');
      if (p.minute === min) btn.classList.add('active');
      btn.textContent = `:${T.pad2(min)}`;
      btn.addEventListener('click', () => {
        p.minute = min;
        renderMinuteSubmenu();
        renderSlotPreview();
      });
      el.minuteSubmenu.appendChild(btn);
    });
  }

  function renderDurationChips() {
    const p = ui.popup;
    el.customDurationInput.value = String(p.durationMin);
    el.durationChips.innerHTML = '';
    DURATION_OPTIONS.forEach((dur) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dur-chip';
      if (p.durationMin === dur) btn.classList.add('active');
      btn.textContent = T.formatDuration(dur);
      btn.addEventListener('click', () => {
        p.durationMin = dur;
        renderDurationChips();
        renderSlotPreview();
      });
      el.durationChips.appendChild(btn);
    });
  }

  function renderCategoryChips() {
    const p = ui.popup;
    el.categoryChips.innerHTML = '';
    store.CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-chip';
      if (p.category === cat.id) btn.classList.add('active');
      btn.style.setProperty('--chip-color', cat.color);
      btn.style.setProperty('--chip-soft', cat.soft);
      btn.innerHTML = `<span class="cat-dot" style="background:${cat.color};margin-top:0"></span>${cat.label}`;
      btn.addEventListener('click', () => {
        p.category = cat.id;
        renderCategoryChips();
      });
      el.categoryChips.appendChild(btn);
    });
  }

  function renderSlotPreview() {
    const state = store.getState();
    const p = ui.popup;
    const startMin = p.hour * 60 + p.minute;
    const endMin = Math.min(1440, startMin + p.durationMin);
    el.slotTimePreview.textContent = `${T.formatTimeRange(startMin, p.durationMin, state.use24h)} (${T.formatDuration(p.durationMin)})`;

    if (p.mode === 'default-new' || p.mode === 'default-edit') {
      el.slotConflictBadge.classList.add('hidden');
      return;
    }

    const blocks = store.getBlocksForDate(state.selectedDate).filter((b) => b.id !== p.blockId);
    const hasConflict = blocks.some(
      (b) => startMin < b.startMin + b.durationMin && endMin > b.startMin
    );
    el.slotConflictBadge.classList.toggle('hidden', !hasConflict);
  }

  function renderEditExtraActions() {
    const state = store.getState();
    const p = ui.popup;
    el.editExtraActions.innerHTML = '';

    if (p.mode === 'edit') {
      const unschedBtn = document.createElement('button');
      unschedBtn.type = 'button';
      unschedBtn.className = 'pill-btn';
      unschedBtn.textContent = 'Move to Tasks';
      unschedBtn.addEventListener('click', () => {
        store.unscheduleBlock(state.selectedDate, p.blockId);
        closeSlotPopup();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'pill-btn danger-subtle';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => {
        store.deleteBlock(state.selectedDate, p.blockId);
        closeSlotPopup();
      });

      el.editExtraActions.appendChild(unschedBtn);
      el.editExtraActions.appendChild(delBtn);
    } else if (p.mode === 'default-edit') {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'pill-btn danger-subtle';
      delBtn.textContent = 'Delete Default';
      delBtn.addEventListener('click', () => {
        store.deleteDefault(p.defaultId);
        closeSlotPopup();
      });
      el.editExtraActions.appendChild(delBtn);
    }
  }

  // Calendar Picker Popup
  function openCalendarPopup() {
    const sel = T.parseDateKey(store.getState().selectedDate);
    ui.calMonthDate = new Date(sel.getFullYear(), sel.getMonth(), 1);
    renderCalendarPopup();
    el.calendarBackdrop.classList.remove('hidden');
  }

  function closeCalendarPopup() {
    el.calendarBackdrop.classList.add('hidden');
  }

  function renderCalendarPopup() {
    const state = store.getState();
    const todayKey = T.getTodayKey();
    const view = ui.calMonthDate;
    const year = view.getFullYear();
    const month = view.getMonth();

    el.calMonthTitle.textContent = view.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });

    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    el.calGrid.innerHTML = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const key = T.toDateKey(d);

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-cell';
      if (d.getMonth() !== month) cell.classList.add('is-muted');
      if (key === todayKey) cell.classList.add('is-today');
      if (key === state.selectedDate) cell.classList.add('active');
      if (store.getBlocksForDate(key).length > 0) cell.classList.add('has-blocks');

      cell.textContent = String(d.getDate());
      cell.addEventListener('click', () => {
        ui.stripOffset = 0;
        store.setSelectedDate(key);
        closeCalendarPopup();
      });
      el.calGrid.appendChild(cell);
    }
  }

  function scrollToCurrentHour() {
    const nowHour = Math.floor(T.getNowMinutes() / 60);
    const target = el.hoursContainer.querySelector(`.hour-tab[data-hour="${nowHour}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderAll() {
    renderClock();
    renderDateStrip();
    renderSidebar();
    renderTimeline();
  }

  // Event Listeners
  function bindEvents() {
    el.prevWeekBtn.addEventListener('click', () => {
      ui.stripOffset -= 3;
      renderDateStrip();
    });

    el.nextWeekBtn.addEventListener('click', () => {
      ui.stripOffset += 3;
      renderDateStrip();
    });

    el.todayBtn.addEventListener('click', () => {
      ui.stripOffset = 0;
      ui.focusedHour = Math.floor(T.getNowMinutes() / 60);
      store.setSelectedDate(T.getTodayKey());
      setTimeout(scrollToCurrentHour, 50);
    });

    el.jumpNowBtn.addEventListener('click', () => {
      ui.stripOffset = 0;
      ui.focusedHour = Math.floor(T.getNowMinutes() / 60);
      store.setSelectedDate(T.getTodayKey());
      setTimeout(scrollToCurrentHour, 50);
    });

    el.sidebarAddHourBtn.addEventListener('click', () => {
      openCreateForHour(ui.focusedHour);
    });

    el.toggle24hBtn.addEventListener('click', () => store.toggle24h());
    el.toggleEarlyBtn.addEventListener('click', () => store.toggleEarlyHours());

    el.clearDayBtn.addEventListener('click', () => {
      const dateKey = store.getState().selectedDate;
      if (store.getBlocksForDate(dateKey).length === 0) return;
      store.clearDateBlocks(dateKey);
    });

    el.quickAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = el.quickTaskTitle.value.trim();
      if (!title) return;
      store.addUnscheduledTask({
        title,
        durationMin: Number(el.quickTaskDuration.value),
        category: el.quickTaskCategory.value,
      });
      el.quickTaskTitle.value = '';
      el.quickTaskTitle.focus();
    });

    el.applyAllDefaultsBtn.addEventListener('click', () => {
      store.applyAllDefaultsToDate(store.getState().selectedDate);
    });

    el.newDefaultBtn.addEventListener('click', () => {
      openSlotPopup({
        mode: 'default-new',
        hour: 18,
        minute: 0,
        durationMin: 60,
        category: 'gym',
        title: '',
        autoApply: true,
      });
    });

    // Calendar popup events
    el.openCalendarBtn.addEventListener('click', openCalendarPopup);
    el.calendarBackdrop.addEventListener('click', (e) => {
      if (e.target === el.calendarBackdrop) closeCalendarPopup();
    });
    el.calPrevMonth.addEventListener('click', () => {
      ui.calMonthDate = new Date(ui.calMonthDate.getFullYear(), ui.calMonthDate.getMonth() - 1, 1);
      renderCalendarPopup();
    });
    el.calNextMonth.addEventListener('click', () => {
      ui.calMonthDate = new Date(ui.calMonthDate.getFullYear(), ui.calMonthDate.getMonth() + 1, 1);
      renderCalendarPopup();
    });

    // Slot popup events
    el.closeSlotPopup.addEventListener('click', closeSlotPopup);
    el.cancelSlotBtn.addEventListener('click', closeSlotPopup);
    el.slotBackdrop.addEventListener('click', (e) => {
      if (e.target === el.slotBackdrop) closeSlotPopup();
    });

    el.popupSourceTabs.querySelectorAll('.seg-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.popup.tab = btn.dataset.tab;
        renderPopupState();
      });
    });

    el.popupPrevHour.addEventListener('click', () => {
      ui.popup.hour = Math.max(0, ui.popup.hour - 1);
      ui.focusedHour = ui.popup.hour;
      ui.popup.minute = store.findSuggestedMinuteInHour(store.getState().selectedDate, ui.popup.hour);
      renderAll();
      renderPopupState();
    });

    el.popupNextHour.addEventListener('click', () => {
      ui.popup.hour = Math.min(23, ui.popup.hour + 1);
      ui.focusedHour = ui.popup.hour;
      ui.popup.minute = store.findSuggestedMinuteInHour(store.getState().selectedDate, ui.popup.hour);
      renderAll();
      renderPopupState();
    });

    el.slotHourSelect.addEventListener('change', () => {
      ui.popup.hour = Number(el.slotHourSelect.value);
      ui.focusedHour = ui.popup.hour;
      renderAll();
      renderMinuteSubmenu();
      renderSlotPreview();
    });

    el.pickFreeMinuteBtn.addEventListener('click', () => {
      ui.popup.minute = store.findSuggestedMinuteInHour(store.getState().selectedDate, ui.popup.hour);
      renderMinuteSubmenu();
      renderSlotPreview();
    });

    el.customDurationInput.addEventListener('input', () => {
      const val = Math.max(5, Math.min(720, Number(el.customDurationInput.value) || 5));
      ui.popup.durationMin = val;
      el.durationChips.querySelectorAll('.dur-chip').forEach((c) => c.classList.remove('active'));
      renderSlotPreview();
    });

    el.slotForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const state = store.getState();
      const p = ui.popup;
      const title = el.slotTitleInput.value.trim();
      if (!title) return;

      const startMin = p.hour * 60 + p.minute;
      const durationMin = Math.max(5, Number(el.customDurationInput.value) || p.durationMin);

      if (p.mode === 'create') {
        ui.focusedHour = p.hour;
        if (p.unscheduledTaskId) {
          store.scheduleUnscheduledTask(state.selectedDate, p.unscheduledTaskId, startMin, durationMin);
        } else {
          store.addBlock(state.selectedDate, {
            title,
            category: p.category,
            startMin,
            durationMin,
          });
        }
        if (el.saveAsDefaultCheck.checked) {
          store.addDefault({
            title,
            category: p.category,
            startMin,
            durationMin,
            autoApply: true,
          });
        }
      } else if (p.mode === 'edit') {
        ui.focusedHour = p.hour;
        store.updateBlock(state.selectedDate, p.blockId, {
          title,
          category: p.category,
          startMin,
          durationMin,
        });
        if (el.saveAsDefaultCheck.checked) {
          store.addDefault({
            title,
            category: p.category,
            startMin,
            durationMin,
            autoApply: true,
          });
        }
      } else if (p.mode === 'default-new') {
        store.addDefault({
          title,
          category: p.category,
          startMin,
          durationMin,
          autoApply: el.defaultAutoApplyCheck.checked,
        });
      } else if (p.mode === 'default-edit') {
        store.updateDefault(p.defaultId, {
          title,
          category: p.category,
          startMin,
          durationMin,
          autoApply: el.defaultAutoApplyCheck.checked,
        });
      }

      closeSlotPopup();
    });

    // Export / Import JSON
    el.exportBtn.addEventListener('click', () => {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `daygrid-backup-${T.getTodayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    el.importInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          store.importJSON(String(reader.result));
        } catch (_err) {
          alert('Could not import file: invalid DayGrid JSON format.');
        }
      };
      reader.readAsText(file);
      el.importInput.value = '';
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (ui.popup.open) closeSlotPopup();
        if (!el.calendarBackdrop.classList.contains('hidden')) closeCalendarPopup();
      }
    });
  }

  // Boot
  populateSelectOptions();
  bindEvents();
  store.subscribe(renderAll);
  renderAll();
  setTimeout(scrollToCurrentHour, 80);
  setInterval(() => {
    renderClock();
    renderTimeline();
    renderActiveHourSidebar();
  }, 30000);
})(window);
