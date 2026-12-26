const traits = {
    ability: {
        title: "資質與態度",
        good: ["聰穎靈活", "理解力強", "領悟快速", "認真專注", "勤勉好學", "主動求知", "善於思考", "舉一反三", "觀察力佳", "表達清晰"],
        middle: ["尚知努力", "穩健進步", "頗有潛力", "表現平穩", "遵照指示", "按部就班", "反應沉穩", "有心學習"],
        bad: ["不夠認真", "欠缺專注", "怠忽學業", "理解較慢", "需多練習", "有待加強", "遲交作業", "缺乏耐心"]
    },
    personality: {
        title: "個性與品德",
        good: ["自律自覺", "誠實守分", "彬彬有禮", "負責盡職", "溫柔敦厚", "樂觀正面", "謙虛有禮", "做事細心", "開朗活潑", "勇於承擔"],
        middle: ["中規中矩", "溫順文靜", "內向害羞", "情緒穩定", "偶爾分心", "依賴性強", "隨和溫順", "不爭不搶"],
        bad: ["粗心健忘", "公務被動", "情緒浮躁", "缺乏自信", "丟三落四", "言行散漫", "常找藉口", "易受影響"]
    },
    social: {
        title: "團體與人際",
        good: ["待人和善", "人緣良好", "善解人意", "樂於助人", "熱心服務", "具領導力", "友愛同學", "願意分享", "樂於合作", "具同理心"],
        middle: ["人際和諧", "較為安靜", "較少互動", "合作被動", "遵守常規", "發言保守", "隨大流", "不常表態"],
        bad: ["不太合群", "不善合作", "較少參與", "過於自我", "計較爭吵", "言詞尖銳", "排斥團體", "易起衝突"]
    },
    talent: {
        title: "專長與才藝",
        good: ["語文能力強", "寫作天賦高", "口語表達強", "數理能力佳", "邏輯思維強", "計算能力好", "表演才能優", "美術天分佳", "音樂感佳", "運動能力強"],
        middle: ["體能活動好", "動作協調佳", "創意點子多", "想像力豐富", "美感能力佳", "具審美觀", "手作能力佳", "喜愛閱讀"],
        bad: ["技能需磨練", "藝術少興趣", "體力需加強", "邏輯常卡關", "口頭表達弱", "手作不靈巧", "寫作需引導", "偏科較明顯"]
    },
    custom: []
};

let selectedStudents = new Set();
let selectedTraits = new Set();
let studentsData = [];
let generatedPrompts = [];
let currentTheme = 'blue';

// 安全的 localStorage 包裝（避免 LINE/FB 內建瀏覽器、無痕模式或空間已滿時拋錯）
function safeGetStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch (e) {
        console.warn(`讀取 localStorage(${key}) 失敗：`, e);
        return null;
    }
}

function safeSetStorage(key, value) {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch (e) {
        console.warn(`寫入 localStorage(${key}) 失敗：`, e);
        return false;
    }
}

function safeRemoveStorage(key) {
    try {
        localStorage.removeItem(key);
    } catch (e) {
        console.warn(`移除 localStorage(${key}) 失敗：`, e);
    }
}

function safeParseJsonObject(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('JSON 根節點不是物件');
    }
    return parsed;
}

function parseStudentKey(studentKey) {
    const dotIndex = studentKey.indexOf('.');
    if (dotIndex === -1) return { id: '', name: studentKey };
    return {
        id: studentKey.slice(0, dotIndex),
        name: studentKey.slice(dotIndex + 1)
    };
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    // 先綁定事件並初始化預設按鈕，確保就算快取異常或封鎖，按鈕依然能正常操作
    setupEventListeners();
    initializeTraitButtons();
    try {
        loadFromLocalStorage();
    } catch (e) {
        console.error('載入本機狀態失敗，已重置異常資料：', e);
        safeRemoveStorage('promptGeneratorState');
        setTheme('blue', false);
    }
    try {
        updateHistoryDropdown();
    } catch (e) {
        console.error('載入歷史紀錄失敗：', e);
        safeRemoveStorage('promptGeneratorHistory');
    }
    renderPromptPreview();
    updateCombinedPromptDisplay();
    
    // 初始化拖曳分類生成器
    try {
        initDragClassify();
    } catch (e) {
        console.error('初始化快速分類失敗：', e);
    }
});

function initializeTraitButtons() {
    Object.entries(traits).forEach(([category, data]) => {
        const container = document.querySelector(`.trait-group.${category} .buttons`);
        if (!container) return;
        container.innerHTML = '';

        if (category === 'custom') {
            traits.custom.forEach(trait => {
                renderCustomTraitButton(container, trait);
            });
            return;
        }

        const levels = [
            { key: 'good', label: '優質評語 (Good)', className: 'level-good', btnClass: 'level-good-btn' },
            { key: 'middle', label: '中等評語 (Middle)', className: 'level-middle', btnClass: 'level-middle-btn' },
            { key: 'bad', label: '待加強的評語 (Needs Improvement)', className: 'level-bad', btnClass: 'level-bad-btn' }
        ];

        levels.forEach(level => {
            const levelList = data[level.key];
            if (!levelList || levelList.length === 0) return;

            const row = document.createElement('div');
            row.className = `trait-level-row ${level.className}`;

            const label = document.createElement('div');
            label.className = 'trait-level-label';
            label.textContent = level.label;
            row.appendChild(label);

            const buttonsContainer = document.createElement('div');
            buttonsContainer.className = 'trait-level-buttons';

            levelList.forEach(trait => {
                const button = document.createElement('button');
                button.textContent = trait;
                button.className = `trait-button ${level.btnClass}`;
                button.onclick = () => toggleTrait(button, trait);
                
                if (selectedTraits.has(trait)) {
                    button.classList.add('selected');
                }
                
                buttonsContainer.appendChild(button);
            });

            row.appendChild(buttonsContainer);
            container.appendChild(row);
        });
    });
}

function setupEventListeners() {
    document.getElementById('generateButtons').onclick = generateStudentButtons;
    document.getElementById('generate').onclick = generatePrompt;
    document.getElementById('copy').onclick = copyCombinedPrompt;
    document.getElementById('copyCombinedBtn').onclick = copyCombinedPrompt;
    document.getElementById('reset').onclick = confirmReset;
    document.getElementById('addCustomTraits').onclick = addCustomTraits;
    document.getElementById('clearCustomTraits').onclick = clearCustomTraits;
    
    // 歷史紀錄相關事件
    document.getElementById('saveHistoryBtn').onclick = saveCurrentToHistory;
    document.getElementById('historySelect').onchange = loadRecordFromHistory;
    document.getElementById('deleteHistoryBtn').onclick = deleteSelectedHistory;
    document.getElementById('exportFileBtn').onclick = exportTextFile;
    document.getElementById('exportJsonBtn').onclick = exportBackupJson;
    document.getElementById('importFile').onchange = importBackupJson;

    document.getElementById('customTraitInput').addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'Enter') {
            addCustomTraits();
        }
    });

    // 設定變更時即時更新合併預覽並儲存（避免複製到舊的年級／字數／模板）
    const onSettingsChanged = () => {
        updateCombinedPromptDisplay();
        saveToLocalStorage();
    };
    ['grade', 'wordCount', 'promptTemplate'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', onSettingsChanged);
            el.addEventListener('change', onSettingsChanged);
        }
    });

    // 個別生成名單輸入框變更時也即時存檔（保留尚未按「確定」的名單文字）
    const studentNamesEl = document.getElementById('studentNames');
    if (studentNamesEl) {
        studentNamesEl.addEventListener('input', saveToLocalStorage);
    }

    // 快速分類設定變更時自動存檔；若預覽區已有內容則即時更新
    const onDragSettingsChanged = () => {
        saveDragStateToLocalStorage();
        refreshDragPreviewIfPresent();
    };
    ['dragGrade', 'dragWordCount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', onDragSettingsChanged);
            el.addEventListener('change', onDragSettingsChanged);
        }
    });

    document.querySelectorAll('.theme-opt').forEach(opt => {
        opt.onclick = () => {
            const theme = opt.getAttribute('data-theme');
            setTheme(theme);
        };
    });
}

function setTheme(theme, persist = true) {
    currentTheme = theme;
    document.body.setAttribute('data-theme', theme);
    
    document.querySelectorAll('.theme-opt').forEach(opt => {
        if (opt.getAttribute('data-theme') === theme) {
            opt.classList.add('active');
        } else {
            opt.classList.remove('active');
        }
    });
    
    if (persist) {
        saveToLocalStorage();
    }
}

function parseStudentEntry(rawName, index) {
    let cleanName = rawName;
    let idStr = String(index + 1).padStart(2, '0');
    const match = rawName.match(/^(\d+)[.．、\s]+(.+)$/);
    if (match) {
        const parsedName = match[2].trim();
        if (parsedName) {
            idStr = String(parseInt(match[1], 10)).padStart(2, '0');
            cleanName = parsedName;
        }
    }
    return {
        id: idStr,
        name: cleanName
    };
}

function findDuplicateStudentIds(students) {
    const byId = new Map();
    students.forEach(s => {
        if (!byId.has(s.id)) byId.set(s.id, []);
        byId.get(s.id).push(s.name);
    });
    const duplicates = [];
    byId.forEach((names, id) => {
        if (names.length > 1) duplicates.push({ id, names });
    });
    return duplicates;
}

function formatDuplicateIdMessage(duplicates) {
    const detail = duplicates.map(d => `${d.id}（${d.names.join('、')}）`).join('；');
    return `發現重複座號：${detail}。請修正編號後再試，以免資料互相覆蓋！`;
}

function renderStudentButtons() {
    selectedStudents.clear();
    const container = document.getElementById('studentButtons');
    if (!container) return;
    container.innerHTML = '';

    studentsData.forEach(student => {
        const button = document.createElement('button');
        button.className = 'student-button';
        button.textContent = `${student.id}.${student.name}`;
        button.onclick = () => toggleStudent(button, student);
        container.appendChild(button);
    });

    if (generatedPrompts.length > 0) {
        generatedPrompts.forEach(p => {
            if (!p) return;
            const studentKey = `${p.studentId}.${p.studentName}`;
            const buttons = document.querySelectorAll('#studentButtons .student-button');
            buttons.forEach(button => {
                if (button.textContent === studentKey) {
                    button.classList.add('generated');
                    button.style.display = 'none';
                }
            });
        });
    }
}

function generateStudentButtons() {
    const names = document.getElementById('studentNames').value.split('\n')
        .map(name => name.trim())
        .filter(name => name);
    
    const parsedStudents = names.map((name, index) => parseStudentEntry(name, index));
    const duplicates = findDuplicateStudentIds(parsedStudents);
    if (duplicates.length > 0) {
        showToast(formatDuplicateIdMessage(duplicates), 'error');
        return false;
    }

    studentsData = parsedStudents;
    renderStudentButtons();
    saveToLocalStorage();
    return true;
}

function toggleStudent(button, student) {
    const studentKey = `${student.id}.${student.name}`;
    if (selectedStudents.has(studentKey)) {
        selectedStudents.delete(studentKey);
        button.classList.remove('selected');
    } else {
        selectedStudents.add(studentKey);
        button.classList.add('selected');
    }
}

function toggleTrait(button, trait) {
    if (selectedTraits.has(trait)) {
        selectedTraits.delete(trait);
        button.classList.remove('selected');
    } else {
        selectedTraits.add(trait);
        button.classList.add('selected');
    }
}

function generatePrompt() {
    if (selectedStudents.size === 0 && selectedTraits.size === 0) {
        showToast('請先點選「學生」與至少一個「特質」！', 'error');
        return;
    }
    if (selectedStudents.size === 0) {
        showToast('請先點選至少一位「學生」按鈕！', 'error');
        return;
    }
    if (selectedTraits.size === 0) {
        showToast('請先點選至少一個「特質」按鈕！', 'error');
        return;
    }

    const grade = document.getElementById('grade').value;
    const wordCount = document.getElementById('wordCount').value;
    const traitsText = Array.from(selectedTraits).join('、');
    const template = document.getElementById('promptTemplate').value;
    
    const selectedStudentArray = Array.from(selectedStudents);
    const parsedSelected = selectedStudentArray.map(studentKey => ({
        studentKey,
        ...parseStudentKey(studentKey)
    }));

    // 防呆：檢查選取中是否有重複座號，或與已排入的不同姓名學生撞號
    const dupSelected = findDuplicateStudentIds(parsedSelected);
    if (dupSelected.length > 0) {
        showToast(formatDuplicateIdMessage(dupSelected), 'error');
        return;
    }
    const idConflicts = parsedSelected.filter(sel =>
        generatedPrompts.some(p => p.studentId === sel.id && p.studentName !== sel.name)
    );
    if (idConflicts.length > 0) {
        const msg = idConflicts.map(c => {
            const exist = generatedPrompts.find(p => p.studentId === c.id);
            return `${c.id}（${exist.studentName}／${c.name}）`;
        }).join('；');
        showToast(`座號與已排入學生衝突：${msg}，已阻止覆蓋！`, 'error');
        return;
    }

    parsedSelected.forEach(({ studentKey, id, name }) => {
        const prompt = template
            .replace(/{grade}/g, grade)
            .replace(/{name}/g, `${id}.${name}`)
            .replace(/\{\{traits\}\}|\{traits\}/g, traitsText)
            .replace(/{wordCount}/g, wordCount);
            
        const existingIndex = generatedPrompts.findIndex(p => p.studentId === id && p.studentName === name);
        const promptData = {
            studentId: id,
            studentName: name,
            prompt: prompt,
            traits: Array.from(selectedTraits)
        };
        
        if (existingIndex > -1) {
            generatedPrompts[existingIndex] = promptData;
        } else {
            generatedPrompts.push(promptData);
        }

        const buttons = document.querySelectorAll('#studentButtons .student-button');
        buttons.forEach(button => {
            if (button.textContent === studentKey) {
                button.classList.add('generated');
                button.style.display = 'none';
            }
        });
    });

    renderPromptPreview();
    updateCombinedPromptDisplay();
    
    selectedTraits.clear();
    document.querySelectorAll('.trait-button').forEach(btn => btn.classList.remove('selected'));
    selectedStudents.clear();
    document.querySelectorAll('#studentButtons .student-button').forEach(btn => btn.classList.remove('selected'));
    
    saveToLocalStorage();
    showToast(`已生成 ${selectedStudentArray.length} 位學生的提示詞！`);
}

function updateCombinedPromptDisplay() {
    const textarea = document.getElementById('combinedPromptText');
    if (!textarea) return;
    
    if (generatedPrompts.length === 0) {
        textarea.value = '';
        return;
    }
    
    const grade = document.getElementById('grade').value;
    const wordCount = document.getElementById('wordCount').value;
    const template = document.getElementById('promptTemplate').value;
    
    let header = template
        .replace(/{grade}/g, grade)
        .replace(/{name}/g, '') // 刪除「以下學生」等贅字，直接接引導語
        .replace(/\{\{traits\}\}|\{traits\}/g, '各學生特質')
        .replace(/{wordCount}/g, wordCount);
        
    if (!header.endsWith('\n') && !header.endsWith('：') && !header.endsWith(':')) {
        header += '：\n';
    } else if (!header.endsWith('\n')) {
        header += '\n';
    }
    
    const studentLines = generatedPrompts.map(p => {
        const traitsList = Array.isArray(p.traits) ? p.traits : [];
        const traitsStr = traitsList.join('、');
        return `${p.studentId}.${p.studentName}{${traitsStr}}`;
    }).join('\n');
    
    textarea.value = header + studentLines;
}

function renderPromptPreview() {
    generatedPrompts.sort((a, b) => a.studentId.localeCompare(b.studentId));
    const previewContainer = document.getElementById('promptPreview');
    previewContainer.innerHTML = '';

    if (generatedPrompts.length === 0) {
        previewContainer.innerHTML = '<p style="color: #64748b; text-align: center; margin: 20px 0;">暫無已排入的學生</p>';
        return;
    }

    generatedPrompts.forEach(item => {
        const card = document.createElement('div');
        card.className = 'prompt-card';
        card.style.display = 'flex';
        card.style.justifyContent = 'space-between';
        card.style.alignItems = 'center';
        card.style.padding = '12px 20px';

        // 安全建立 DOM 節點與事件監聽，避免特殊姓名（如 '）失效或 XSS 注入
        const titleEl = document.createElement('strong');
        titleEl.textContent = `${item.studentId}. ${item.studentName}`;

        const actionsEl = document.createElement('div');
        actionsEl.className = 'card-actions';

        const restoreBtn = document.createElement('button');
        restoreBtn.className = 'card-btn restore';
        restoreBtn.textContent = '復原';
        restoreBtn.addEventListener('click', () => window.restoreStudent(item.studentId, item.studentName));

        actionsEl.appendChild(restoreBtn);
        card.appendChild(titleEl);
        card.appendChild(actionsEl);
        previewContainer.appendChild(card);
    });
}

window.restoreStudent = function(id, name) {
    generatedPrompts = generatedPrompts.filter(p => !(p.studentId === id && p.studentName === name));
    renderPromptPreview();
    updateCombinedPromptDisplay();
    
    const studentKey = `${id}.${name}`;
    const buttons = document.querySelectorAll('#studentButtons .student-button');
    buttons.forEach(button => {
        if (button.textContent === studentKey) {
            button.classList.remove('generated');
            button.style.display = 'inline-block';
        }
    });
    saveToLocalStorage();
};

function copyCombinedPrompt() {
    const textarea = document.getElementById('combinedPromptText');
    if (!textarea || !textarea.value) {
        showToast('沒有可複製的合併提示詞！', 'error');
        return;
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
        showToast('瀏覽器不支援自動複製，請手動全選複製', 'error');
        return;
    }
    navigator.clipboard.writeText(textarea.value)
        .then(() => showToast('全班合併提示詞已複製！'))
        .catch(() => showToast('複製失敗，請手動全選複製', 'error'));
}

// 歷史紀錄相關函式
function getHistoryObject() {
    const savedHistory = safeGetStorage('promptGeneratorHistory');
    if (!savedHistory) return {};
    try {
        return safeParseJsonObject(savedHistory);
    } catch (e) {
        console.error('歷史紀錄格式異常，已清除：', e);
        safeRemoveStorage('promptGeneratorHistory');
        return {};
    }
}

function updateHistoryDropdown() {
    const select = document.getElementById('historySelect');
    if (!select) return;
    select.innerHTML = '<option value="">-- 選擇載入歷史紀錄以進行編輯 --</option>';
    
    const history = getHistoryObject();
    Object.keys(history).sort().forEach(name => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
    });
}

function saveCurrentToHistory() {
    const gradeVal = document.getElementById('grade').value;
    const gradeName = gradeVal ? `${gradeVal}年級` : '未指定年級';
    const now = new Date();
    const rocYear = now.getFullYear() - 1911;
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const baseName = `${rocYear}年${month}月{${gradeName}}評語提示詞紀錄`;
    
    const history = getHistoryObject();
    const uniqueName = getUniqueRecordName(baseName, Object.keys(history));
    
    const state = {
        grade: gradeVal,
        wordCount: document.getElementById('wordCount').value,
        template: document.getElementById('promptTemplate').value,
        studentsData: studentsData,
        generatedPrompts: generatedPrompts,
        theme: currentTheme
    };
    
    history[uniqueName] = state;
    if (!safeSetStorage('promptGeneratorHistory', JSON.stringify(history))) {
        showToast('儲存失敗：瀏覽器封鎖了本機儲存空間或容量已滿', 'error');
        return;
    }
    
    updateHistoryDropdown();
    document.getElementById('historySelect').value = uniqueName;
    showToast(`已成功儲存紀錄：「${uniqueName}」`);
}

function getUniqueRecordName(baseName, existingNames) {
    if (!existingNames.includes(baseName)) {
        return baseName;
    }
    let counter = 1;
    while (existingNames.includes(`${baseName}_${counter}`)) {
        counter++;
    }
    return `${baseName}_${counter}`;
}

function loadRecordFromHistory() {
    const select = document.getElementById('historySelect');
    const selectedName = select.value;
    if (!selectedName) return;
    
    const history = getHistoryObject();
    const state = history[selectedName];
    if (state && typeof state === 'object') {
        document.getElementById('grade').value = state.grade || '';
        document.getElementById('wordCount').value = state.wordCount || '100';
        if (state.template) {
            document.getElementById('promptTemplate').value = state.template;
        }
        studentsData = Array.isArray(state.studentsData) ? state.studentsData.filter(s => s && typeof s === 'object' && s.name) : [];
        generatedPrompts = Array.isArray(state.generatedPrompts) ? state.generatedPrompts.filter(p => p && typeof p === 'object') : [];
        
        const fallbackText = studentsData.map(s => s.id ? `${s.id}.${s.name}` : s.name).join('\n');
        document.getElementById('studentNames').value = typeof state.studentNamesRaw === 'string' ? state.studentNamesRaw : fallbackText;
        renderStudentButtons();
        
        if (state.theme) {
            setTheme(state.theme);
        }
        
        renderPromptPreview();
        updateCombinedPromptDisplay();
        saveToLocalStorage();
        showToast(`已載入歷史紀錄：「${selectedName}」`);
    }
}

function deleteSelectedHistory() {
    const select = document.getElementById('historySelect');
    const selectedName = select.value;
    if (!selectedName) {
        showToast('請先選擇要刪除的紀錄！', 'error');
        return;
    }
    if (confirm(`確定要刪除此筆歷史紀錄嗎？「${selectedName}」`)) {
        const history = getHistoryObject();
        delete history[selectedName];
        safeSetStorage('promptGeneratorHistory', JSON.stringify(history));
        updateHistoryDropdown();
        showToast(`已刪除紀錄：「${selectedName}」`);
    }
}

function exportTextFile() {
    const textarea = document.getElementById('combinedPromptText');
    if (!textarea || !textarea.value) {
        showToast('沒有可匯出的提示詞內容！', 'error');
        return;
    }
    
    const gradeVal = document.getElementById('grade').value;
    const gradeName = gradeVal ? `${gradeVal}年級` : '未指定年級';
    const now = new Date();
    const rocYear = now.getFullYear() - 1911;
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const filename = `${rocYear}年${month}月{${gradeName}}評語提示詞紀錄.txt`;
    
    const blob = new Blob([textarea.value], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast(`已下載純文字檔`);
}

function getCurrentStateSnapshot() {
    return {
        grade: document.getElementById('grade').value,
        wordCount: document.getElementById('wordCount').value,
        template: document.getElementById('promptTemplate').value,
        studentNamesRaw: document.getElementById('studentNames').value,
        studentsData: studentsData,
        generatedPrompts: generatedPrompts,
        theme: currentTheme
    };
}

function getCurrentDragStateSnapshot() {
    return {
        grade: document.getElementById('dragGrade').value,
        wordCount: document.getElementById('dragWordCount').value,
        studentNames: document.getElementById('dragStudentNames').value,
        classification: dragClassification,
        studentsData: dragStudentsData,
        typeConfigs: dragTypeConfigs
    };
}

function exportBackupJson() {
    const backup = {
        _putiBackupVersion: 2,
        exportedAt: new Date().toISOString(),
        history: getHistoryObject(),
        currentState: getCurrentStateSnapshot(),
        customTraits: Array.isArray(traits.custom) ? traits.custom : [],
        dragState: getCurrentDragStateSnapshot()
    };
    const gradeVal = document.getElementById('grade').value;
    const gradeName = gradeVal ? `${gradeVal}年級` : '未指定年級';
    const now = new Date();
    const rocYear = now.getFullYear() - 1911;
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const filename = `${rocYear}年${month}月{${gradeName}}評語提示詞完整備份.json`;
    
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('已下載完整備份檔（含歷史紀錄、目前進度、自訂特質與快速分類）');
}

function importBackupJson(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = safeParseJsonObject(e.target.result);
            const isV2 = imported._putiBackupVersion === 2;
            const importedHistory = isV2
                ? (imported.history && typeof imported.history === 'object' && !Array.isArray(imported.history) ? imported.history : {})
                : imported;

            const history = getHistoryObject();
            let addedCount = 0;
            let renamedCount = 0;
            let skippedCount = 0;
            let firstLoadedKey = null;

            Object.keys(importedHistory).forEach(key => {
                const record = importedHistory[key];
                if (!record || typeof record !== 'object' || Array.isArray(record)) return;

                if (!Object.prototype.hasOwnProperty.call(history, key)) {
                    history[key] = record;
                    addedCount++;
                    if (!firstLoadedKey) firstLoadedKey = key;
                } else {
                    const uniqueKey = getUniqueRecordName(key, Object.keys(history));
                    const keepBoth = confirm(
                        `發現同名紀錄「${key}」！\n` +
                        `按「確定」→ 自動改名為「${uniqueKey}」保留兩份\n` +
                        `按「取消」→ 跳過不匯入（保留原本紀錄）`
                    );
                    if (keepBoth) {
                        history[uniqueKey] = record;
                        renamedCount++;
                        if (!firstLoadedKey) firstLoadedKey = uniqueKey;
                    } else {
                        skippedCount++;
                    }
                }
            });

            safeSetStorage('promptGeneratorHistory', JSON.stringify(history));
            updateHistoryDropdown();

            let restoredExtras = false;
            if (isV2) {
                const hasExtras = imported.currentState || Array.isArray(imported.customTraits) || imported.dragState;
                if (hasExtras && confirm('偵測到這份備份包含「目前未儲存進度／自訂特質／快速分類」，是否一併還原？\n（按「取消」則僅匯入歷史紀錄）')) {
                    if (imported.currentState && typeof imported.currentState === 'object') {
                        safeSetStorage('promptGeneratorState', JSON.stringify(imported.currentState));
                        loadFromLocalStorage();
                        renderPromptPreview();
                        updateCombinedPromptDisplay();
                    }
                    if (Array.isArray(imported.customTraits)) {
                        safeSetStorage('customTraits', JSON.stringify(imported.customTraits));
                        loadCustomTraitsFromStorage();
                    }
                    if (imported.dragState && typeof imported.dragState === 'object') {
                        safeSetStorage('dragPromptGeneratorState', JSON.stringify(imported.dragState));
                        loadDragStateFromLocalStorage();
                    }
                    restoredExtras = true;
                }
            }

            const summary = [`新增 ${addedCount} 筆`];
            if (renamedCount > 0) summary.push(`改名保留 ${renamedCount} 筆`);
            if (skippedCount > 0) summary.push(`略過 ${skippedCount} 筆`);
            if (restoredExtras) {
                summary.push('已還原目前進度與快速分類');
            } else if (firstLoadedKey) {
                summary.push('目前畫面未變動，可從「本機歷史紀錄」選單自行載入');
            }
            showToast(`匯入完成：${summary.join('、')}`);
        } catch (err) {
            showToast('匯入失敗：檔案格式不正確！', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function confirmReset() {
    if (confirm('確定要重置所有內容嗎？此操作無法復原！')) {
        if (confirm('再次確認要重置？')) {
            resetAll();
        }
    }
}

function resetAll() {
    document.getElementById('promptPreview').innerHTML = '<p style="color: #64748b; text-align: center; margin: 20px 0;">暫無已排入的學生</p>';
    const combinedText = document.getElementById('combinedPromptText');
    if (combinedText) combinedText.value = '';
    
    document.querySelectorAll('#studentButtons .student-button').forEach(button => {
        button.style.display = 'inline-block';
        button.classList.remove('selected', 'generated');
    });
    selectedStudents.clear();
    selectedTraits.clear();
    generatedPrompts = [];
    document.querySelectorAll('.trait-button').forEach(button => {
        button.classList.remove('selected');
    });
    
    document.getElementById('customTraitInput').value = '';
    safeRemoveStorage('promptGeneratorState');
    showToast('已重置所有資料');
}

function saveToLocalStorage() {
    safeSetStorage('promptGeneratorState', JSON.stringify(getCurrentStateSnapshot()));
}

function loadFromLocalStorage() {
    const saved = safeGetStorage('promptGeneratorState');
    if (saved) {
        let state;
        try {
            state = safeParseJsonObject(saved);
        } catch (e) {
            console.error('本機暫存格式異常，已清除：', e);
            safeRemoveStorage('promptGeneratorState');
            setTheme('blue', false);
            loadCustomTraitsFromStorage();
            return;
        }
        document.getElementById('grade').value = state.grade || '';
        document.getElementById('wordCount').value = state.wordCount || '100';
        if (typeof state.template === 'string' && state.template) {
            document.getElementById('promptTemplate').value = state.template;
        }
        if (Array.isArray(state.generatedPrompts)) {
            generatedPrompts = state.generatedPrompts.filter(p => p && typeof p === 'object');
        } else {
            generatedPrompts = [];
        }
        if (typeof state.theme === 'string' && state.theme) {
            setTheme(state.theme, false);
        } else {
            setTheme('blue', false);
        }
        studentsData = Array.isArray(state.studentsData)
            ? state.studentsData.filter(s => s && typeof s === 'object' && s.name)
            : [];
        const fallbackText = studentsData.map(s => s.id ? `${s.id}.${s.name}` : s.name).join('\n');
        document.getElementById('studentNames').value = typeof state.studentNamesRaw === 'string' ? state.studentNamesRaw : fallbackText;
        renderStudentButtons();
    } else {
        setTheme('blue', false);
    }
    
    loadCustomTraitsFromStorage();
}

function addCustomTraits() {
    const input = document.getElementById('customTraitInput');
    const inputText = input.value.trim();
    
    if (!inputText) {
        alert('請輸入特質內容！');
        return;
    }
    
    const newTraits = inputText.split('\n')
        .map(trait => trait.trim())
        .filter(trait => trait);
    
    if (newTraits.length === 0) {
        alert('請輸入有效的特質內容！');
        return;
    }
    
    if (traits.custom.length + newTraits.length > 60) {
        alert(`新增後將超過60個特質限制！\n目前有 ${traits.custom.length} 個，嘗試新增 ${newTraits.length} 個`);
        return;
    }
    
    const container = document.querySelector('.trait-group.custom .buttons');
    if (!container) return;
    let addedCount = 0;
    
    newTraits.forEach(traitText => {
        traits.custom.push(traitText);
        renderCustomTraitButton(container, traitText);
        addedCount++;
    });
    
    input.value = '';
    saveCustomTraitsToStorage();
    showToast(`成功新增 ${addedCount} 個自定義特質！`);
}

function renderCustomTraitButton(container, traitText) {
    const button = document.createElement('button');
    button.textContent = traitText;
    button.className = 'trait-button custom-trait-button';
    button.onclick = () => toggleTrait(button, traitText);
    
    if (selectedTraits.has(traitText)) {
        button.classList.add('selected');
    }
    
    const deleteBtn = document.createElement('span');
    deleteBtn.textContent = '×';
    deleteBtn.className = 'delete-trait';
    deleteBtn.onclick = (e) => {
        e.stopPropagation();
        removeCustomTrait(traitText, button);
    };
    button.appendChild(deleteBtn);
    container.appendChild(button);
}

function removeCustomTrait(trait, button) {
    if (confirm(`確定要刪除「${trait}」嗎？`)) {
        const index = traits.custom.indexOf(trait);
        if (index > -1) {
            traits.custom.splice(index, 1);
        }
        selectedTraits.delete(trait);
        button.remove();
        saveCustomTraitsToStorage();
        showToast(`已刪除特質「${trait}」`);
    }
}

function clearCustomTraits() {
    if (traits.custom.length === 0) {
        alert('沒有自定義特質可以清空！');
        return;
    }
    
    if (confirm('確定要清空所有自定義特質嗎？此操作無法復原！')) {
        traits.custom.forEach(trait => selectedTraits.delete(trait));
        traits.custom = [];
        
        const container = document.querySelector('.trait-group.custom .buttons');
        if (container) container.innerHTML = '';
        
        saveCustomTraitsToStorage();
        showToast('已清空所有自定義特質');
    }
}

function saveCustomTraitsToStorage() {
    safeSetStorage('customTraits', JSON.stringify(traits.custom));
}

function loadCustomTraitsFromStorage() {
    const saved = safeGetStorage('customTraits');
    if (saved) {
        let customTraits;
        try {
            customTraits = JSON.parse(saved);
            if (!Array.isArray(customTraits)) customTraits = [];
        } catch (e) {
            console.error('自定義特質格式異常，已清除：', e);
            safeRemoveStorage('customTraits');
            customTraits = [];
        }
        traits.custom = customTraits;
        
        const container = document.querySelector('.trait-group.custom .buttons');
        if (!container) return;
        container.innerHTML = '';
        
        customTraits.forEach(trait => {
            renderCustomTraitButton(container, trait);
        });
    }
}

function showToast(msg, type = 'info') {
    const oldToast = document.querySelector('.toast-notification');
    if (oldToast) oldToast.remove();

    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    if (type === 'error') {
        toast.style.background = '#dc2626';
        toast.style.fontWeight = '700';
        toast.style.boxShadow = '0 10px 25px -5px rgba(220, 38, 38, 0.45)';
    }
    toast.textContent = msg;
    document.body.appendChild(toast);
    
    toast.offsetHeight; // force reflow
    toast.classList.add('show');
    const duration = type === 'error' ? 3500 : 2800;
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 350);
    }, duration);
}

window.switchTab = function(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    if (tabId === 'generator') {
        document.getElementById('generatorTab').classList.add('active');
        document.getElementById('tabBtnGenerator').classList.add('active');
    } else if (tabId === 'dragclassify') {
        document.getElementById('dragclassifyTab').classList.add('active');
        document.getElementById('tabBtnDragClassify').classList.add('active');
    } else {
        document.getElementById('guideTab').classList.add('active');
        document.getElementById('tabBtnGuide').classList.add('active');
    }
};

// ==========================================
// 快速分類（拖曳分類）生成器邏輯區
// ==========================================
let dragDraggingElement = null;
let dragSelectedButtons = new Set();
let dragClassification = {}; // { "studentKey": "typeZone" }
let dragStudentsData = [];

// 預設分類與描述
const defaultDragTypeConfigs = {
    'zone-excellent': { type: '品學兼優型', desc: '博學多才、德行兼備、勤學好問、穩重踏實' },
    'zone-earnest': { type: '穩健認真型', desc: '踏實肯幹、專注投入、穩中求進、細心謹慎' },
    'zone-responsible': { type: '負責服務型', desc: '樂於助人、盡心盡力、服務熱忱、團隊精神' },
    'zone-friendly': { type: '合群友善型', desc: '親切友善、樂於分享、團結合作、互助互愛' },
    'zone-creative': { type: '創意思維型', desc: '創意無限、思路敏捷、敢於突破、獨立思考' },
    'zone-athletic': { type: '陽光體育型', desc: '活力四射、身心健全、熱愛運動、團隊合作' },
    'zone-potential': { type: '潛力待發型', desc: '潛能無限、厚積薄發、靜水深流、自我激勵' },
    'zone-unproductive': { type: '欠缺努力型', desc: '三心二意、漫不經心、心猿意馬、虎頭蛇尾' }
};

// 儲存目前分類與描述的設定，預設為 default
let dragTypeConfigs = JSON.parse(JSON.stringify(defaultDragTypeConfigs));

function initDragClassify() {
    setupDragEventListeners();
    setupEditableCardLabels();
    loadDragStateFromLocalStorage();
}

function setupDragEventListeners() {
    const confirmBtn = document.getElementById('dragConfirmStudents');
    if (confirmBtn) {
        confirmBtn.onclick = generateDragStudentButtons;
    }

    const generateBtn = document.getElementById('dragGenerate');
    if (generateBtn) {
        generateBtn.onclick = generateDragPrompts;
    }

    const copyBtn = document.getElementById('dragCopy');
    if (copyBtn) {
        copyBtn.onclick = copyDragPrompts;
    }

    const resetBtn = document.getElementById('dragReset');
    if (resetBtn) {
        resetBtn.onclick = confirmDragReset;
    }

    const clearStudentsBtn = document.getElementById('dragClearStudents');
    if (clearStudentsBtn) {
        clearStudentsBtn.onclick = () => {
            if (dragStudentsData.length === 0 && !document.getElementById('dragStudentNames').value.trim()) {
                showToast('目前沒有可清空的學生名單！', 'error');
                return;
            }
            if (confirm('確定要清空所有學生與分類位置嗎？（會保留年級、字數與自訂分類標題／描述）')) {
                clearDragStudents();
            }
        };
    }

    // 拖曳至待分類區（學生池）
    const studentPool = document.getElementById('dragStudentButtons');
    if (studentPool) {
        studentPool.addEventListener('dragover', (e) => e.preventDefault());
        studentPool.addEventListener('drop', (e) => {
            e.preventDefault();
            if (dragDraggingElement) {
                studentPool.appendChild(dragDraggingElement);
                const studentKey = dragDraggingElement.getAttribute('data-student-key');
                delete dragClassification[studentKey];
                saveDragStateToLocalStorage();
                refreshDragPreviewIfPresent();
            }
        });
    }

    // 設置 8 個分類區的拖放與點擊事件
    document.querySelectorAll('.drag-type-card').forEach(card => {
        const dropZone = card.querySelector('.drag-drop-zone');

        // HTML5 拖放事件
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('dragover');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            const type = card.getAttribute('data-type');
            if (dragDraggingElement) {
                dropZone.appendChild(dragDraggingElement);
                const studentKey = dragDraggingElement.getAttribute('data-student-key');
                dragClassification[studentKey] = type;
                saveDragStateToLocalStorage();
                refreshDragPreviewIfPresent();
            }
        });

        // 點擊移動事件（行動端 / 快速點擊）
        card.addEventListener('click', (e) => {
            // 如果點擊的是學生按鈕或正處於編輯狀態的文字，不觸發移入
            if (e.target.classList.contains('student-button') || e.target.contentEditable === "true") {
                return;
            }
            const type = card.getAttribute('data-type');
            if (dragSelectedButtons.size > 0) {
                dragSelectedButtons.forEach(btn => {
                    dropZone.appendChild(btn);
                    btn.classList.remove('active-drag');
                    const studentKey = btn.getAttribute('data-student-key');
                    dragClassification[studentKey] = type;
                });
                dragSelectedButtons.clear();
                saveDragStateToLocalStorage();
                refreshDragPreviewIfPresent();
                showToast(`已將學生移入「${type}」`);
            }
        });
    });
}

// 設置雙擊編輯卡片標題及描述
function setupEditableCardLabels() {
    document.querySelectorAll('.drag-type-card').forEach(card => {
        const h3 = card.querySelector('h3');
        const desc = card.querySelector('.drag-type-desc');
        
        // 取得該卡片的 class 來作為 config 索引
        let slotClass = '';
        card.classList.forEach(cls => {
            if (cls.startsWith('zone-')) {
                slotClass = cls;
            }
        });

        if (!slotClass) return;

        h3.addEventListener('dblclick', () => {
            enterCardEditMode(h3, 'title', slotClass, card);
        });

        desc.addEventListener('dblclick', () => {
            enterCardEditMode(desc, 'desc', slotClass, card);
        });
    });
}

function enterCardEditMode(el, fieldType, slotClass, card) {
    el.contentEditable = "true";
    el.focus();
    el.classList.add('editing-active');

    // 選取所有文字
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);

    const keydownHandler = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            el.blur();
        }
    };

    const blurHandler = () => {
        el.contentEditable = "false";
        el.classList.remove('editing-active');
        el.removeEventListener('keydown', keydownHandler);
        el.removeEventListener('blur', blurHandler);

        const newValue = el.textContent.trim();
        const oldType = card.getAttribute('data-type');

        if (fieldType === 'title') {
            if (!newValue) {
                el.textContent = dragTypeConfigs[slotClass].type;
                return;
            }

            // 更新 classification 裡舊類型的名稱對應
            Object.keys(dragClassification).forEach(studentKey => {
                if (dragClassification[studentKey] === oldType) {
                    dragClassification[studentKey] = newValue;
                }
            });

            // 更新設定檔與 DOM data-type 屬性
            dragTypeConfigs[slotClass].type = newValue;
            card.setAttribute('data-type', newValue);
            
            showToast(`分類標題已修改為：「${newValue}」`);
        } else if (fieldType === 'desc') {
            if (!newValue) {
                el.textContent = dragTypeConfigs[slotClass].desc;
                return;
            }
            dragTypeConfigs[slotClass].desc = newValue;
            showToast(`評語描述已修改為：「${newValue}」`);
        }

        saveDragStateToLocalStorage();
        refreshDragPreviewIfPresent();
    };

    el.addEventListener('keydown', keydownHandler);
    el.addEventListener('blur', blurHandler);
}

function clearDragStudents(toastMsg = '已清空快速分類學生名單') {
    dragClassification = {};
    dragStudentsData = [];
    dragSelectedButtons.clear();

    const pool = document.getElementById('dragStudentButtons');
    if (pool) pool.innerHTML = '';

    document.querySelectorAll('.drag-drop-zone').forEach(zone => zone.innerHTML = '');

    const textarea = document.getElementById('dragStudentNames');
    if (textarea) textarea.value = '';

    const preview = document.getElementById('dragPromptPreview');
    if (preview) preview.value = '';

    saveDragStateToLocalStorage();
    if (toastMsg) showToast(toastMsg);
}

function generateDragStudentButtons() {
    const textarea = document.getElementById('dragStudentNames');
    if (!textarea) return;

    const names = textarea.value.split('\n')
        .map(name => name.trim())
        .filter(name => name);
    
    if (names.length === 0) {
        clearDragStudents('名單為空，已清空學生按鈕');
        return;
    }

    const parsedStudents = names.map((name, index) => parseStudentEntry(name, index));
    const duplicates = findDuplicateStudentIds(parsedStudents);
    if (duplicates.length > 0) {
        showToast(formatDuplicateIdMessage(duplicates), 'error');
        return;
    }

    dragStudentsData = parsedStudents;
    // 移除已不在新名單中的舊分類紀錄
    const validKeys = new Set(dragStudentsData.map(s => `${s.id}.${s.name}`));
    Object.keys(dragClassification).forEach(k => {
        if (!validKeys.has(k)) delete dragClassification[k];
    });

    renderDragStudentButtons();
    saveDragStateToLocalStorage();
    refreshDragPreviewIfPresent();
}

function renderDragStudentButtons() {
    const pool = document.getElementById('dragStudentButtons');
    if (!pool) return;
    pool.innerHTML = '';

    // 清空所有分類區的 HTML
    document.querySelectorAll('.drag-drop-zone').forEach(zone => zone.innerHTML = '');

    dragStudentsData.forEach(student => {
        const studentKey = `${student.id}.${student.name}`;
        
        const button = document.createElement('button');
        button.className = 'student-button';
        button.draggable = true;
        button.textContent = studentKey;
        button.setAttribute('data-student-key', studentKey);

        button.addEventListener('dragstart', (e) => {
            dragDraggingElement = button;
            e.dataTransfer.setData('text/plain', '');
        });

        button.addEventListener('click', (e) => {
            e.stopPropagation();
            
            const isUnclassified = button.parentElement.id === 'dragStudentButtons';
            if (isUnclassified) {
                if (dragSelectedButtons.has(button)) {
                    dragSelectedButtons.delete(button);
                    button.classList.remove('active-drag');
                } else {
                    dragSelectedButtons.add(button);
                    button.classList.add('active-drag');
                }
            } else {
                pool.appendChild(button);
                button.classList.remove('active-drag');
                dragSelectedButtons.delete(button);
                delete dragClassification[studentKey];
                saveDragStateToLocalStorage();
                refreshDragPreviewIfPresent();
                showToast(`已將 ${student.name} 移回待分類區`);
            }
        });

        // 依據名稱匹配對應的 data-type 分類區（直接比對屬性，避免特殊字元破壞 CSS selector）
        const assignedZoneType = dragClassification[studentKey];
        if (assignedZoneType) {
            let targetZone = null;
            document.querySelectorAll('.drag-type-card').forEach(card => {
                if (!targetZone && card.getAttribute('data-type') === assignedZoneType) {
                    targetZone = card.querySelector('.drag-drop-zone');
                }
            });
            if (targetZone) {
                targetZone.appendChild(button);
                return;
            }
        }
        pool.appendChild(button);
    });
}

function collectDragStudentsStatus() {
    const classifiedStudents = [];
    document.querySelectorAll('.drag-type-card').forEach(card => {
        const type = card.getAttribute('data-type');
        const desc = card.querySelector('.drag-type-desc').textContent.trim();
        const dropZone = card.querySelector('.drag-drop-zone');
        const buttons = dropZone.querySelectorAll('.student-button');

        buttons.forEach(btn => {
            const studentKey = btn.getAttribute('data-student-key');
            const { id, name } = parseStudentKey(studentKey);
            classifiedStudents.push({ id, name, type, desc });
        });
    });

    const unclassifiedStudents = [];
    const pool = document.getElementById('dragStudentButtons');
    if (pool) {
        pool.querySelectorAll('.student-button').forEach(btn => {
            const studentKey = btn.getAttribute('data-student-key');
            if (studentKey) unclassifiedStudents.push(studentKey);
        });
    }

    return { classifiedStudents, unclassifiedStudents };
}

function refreshDragPreviewIfPresent() {
    const preview = document.getElementById('dragPromptPreview');
    if (!preview || !preview.value.trim()) return;
    const { classifiedStudents } = collectDragStudentsStatus();
    if (classifiedStudents.length === 0) {
        preview.value = '';
        return;
    }
    renderDragPromptsText(false);
}

function renderDragPromptsText(warnMissing = true) {
    const grade = document.getElementById('dragGrade').value;
    const wordCount = document.getElementById('dragWordCount').value;
    const preview = document.getElementById('dragPromptPreview');
    if (!preview) return;
    if (!grade) {
        if (warnMissing) showToast('請先選擇年級！', 'error');
        return;
    }

    const { classifiedStudents, unclassifiedStudents } = collectDragStudentsStatus();
    if (classifiedStudents.length === 0) {
        if (warnMissing) showToast('請先將學生拖曳或點擊移入分類區！', 'error');
        return;
    }

    // 生成時若還有未分類學生，明確提醒人數與名單，避免默默漏掉學生
    if (warnMissing && unclassifiedStudents.length > 0) {
        const previewList = unclassifiedStudents.slice(0, 8).join('、') +
            (unclassifiedStudents.length > 8 ? ` 等 ${unclassifiedStudents.length} 人` : '');
        const proceed = confirm(
            `還有 ${unclassifiedStudents.length} 位學生尚未分類：${previewList}。\n` +
            `確定仍要只為已分類的 ${classifiedStudents.length} 位學生生成提示詞嗎？`
        );
        if (!proceed) {
            showToast(`已取消生成，請先完成剩餘 ${unclassifiedStudents.length} 位學生分類`, 'error');
            return;
        }
    }

    // 排序學生：依座號
    classifiedStudents.sort((a, b) => a.id.localeCompare(b.id));

    // 生成提示詞
    const prompts = classifiedStudents.map(student => 
        `請為${grade}年級的學生「${student.id}.${student.name}」，根據他的特質「${student.type}：${student.desc}」，用「正面、溫暖、鼓勵」的評語風格，生成「${wordCount}字」有創意、不重複的期末評語。\n\n`
    );

    preview.value = prompts.join('');
    saveDragStateToLocalStorage();
    if (warnMissing) {
        if (unclassifiedStudents.length > 0) {
            showToast(`已生成 ${classifiedStudents.length} 位（尚有 ${unclassifiedStudents.length} 位未分類）`, 'error');
        } else {
            showToast(`已為全部 ${classifiedStudents.length} 位學生生成評語提示詞！`);
        }
    }
}

function generateDragPrompts() {
    renderDragPromptsText(true);
}

function copyDragPrompts() {
    const preview = document.getElementById('dragPromptPreview');
    if (!preview || !preview.value) {
        showToast('沒有可複製的提示詞！', 'error');
        return;
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
        showToast('瀏覽器不支援自動複製，請手動全選複製', 'error');
        return;
    }

    navigator.clipboard.writeText(preview.value)
        .then(() => showToast('提示詞已複製到剪貼簿！'))
        .catch(() => showToast('複製失敗，請手動全選複製', 'error'));
}

function confirmDragReset() {
    if (confirm('確定要重置快速分類資料嗎？此操作將會還原所有分類狀態、自訂卡片標籤與輸入名單！')) {
        dragClassification = {};
        dragStudentsData = [];
        dragSelectedButtons.clear();
        
        // 還原卡片設定
        dragTypeConfigs = JSON.parse(JSON.stringify(defaultDragTypeConfigs));
        applyCardConfigsToDOM();

        const pool = document.getElementById('dragStudentButtons');
        if (pool) pool.innerHTML = '';
        
        document.querySelectorAll('.drag-drop-zone').forEach(zone => zone.innerHTML = '');
        
        document.getElementById('dragStudentNames').value = '';
        document.getElementById('dragGrade').value = '';
        document.getElementById('dragWordCount').value = '150';
        document.getElementById('dragPromptPreview').value = '';
        
        safeRemoveStorage('dragPromptGeneratorState');
        showToast('已重置快速分類所有資料與卡片設定');
    }
}

function applyCardConfigsToDOM() {
    Object.entries(dragTypeConfigs).forEach(([slotClass, config]) => {
        const card = document.querySelector(`.drag-type-card.${slotClass}`);
        if (card) {
            card.setAttribute('data-type', config.type);
            const h3 = card.querySelector('h3');
            if (h3) h3.textContent = config.type;
            const desc = card.querySelector('.drag-type-desc');
            if (desc) desc.textContent = config.desc;
        }
    });
}

function saveDragStateToLocalStorage() {
    const state = {
        grade: document.getElementById('dragGrade').value,
        wordCount: document.getElementById('dragWordCount').value,
        studentNames: document.getElementById('dragStudentNames').value,
        classification: dragClassification,
        studentsData: dragStudentsData,
        typeConfigs: dragTypeConfigs
    };
    safeSetStorage('dragPromptGeneratorState', JSON.stringify(state));
}

function loadDragStateFromLocalStorage() {
    dragSelectedButtons.clear();
    const preview = document.getElementById('dragPromptPreview');
    const saved = safeGetStorage('dragPromptGeneratorState');
    if (saved) {
        try {
            const state = safeParseJsonObject(saved);
            document.getElementById('dragGrade').value = state.grade || '';
            document.getElementById('dragWordCount').value = state.wordCount || '150';
            document.getElementById('dragStudentNames').value = state.studentNames || '';
            
            // 載入自訂標題與說明
            if (state.typeConfigs && typeof state.typeConfigs === 'object' && !Array.isArray(state.typeConfigs)) {
                dragTypeConfigs = state.typeConfigs;
            } else {
                dragTypeConfigs = JSON.parse(JSON.stringify(defaultDragTypeConfigs));
            }
            applyCardConfigsToDOM();

            dragClassification = (state.classification && typeof state.classification === 'object' && !Array.isArray(state.classification)) ? state.classification : {};
            dragStudentsData = Array.isArray(state.studentsData) ? state.studentsData.filter(s => s && typeof s === 'object' && s.name) : [];

            renderDragStudentButtons();
            if (preview && dragStudentsData.length === 0) preview.value = '';
        } catch (e) {
            console.error('載入快速分類快取失敗，已清除：', e);
            safeRemoveStorage('dragPromptGeneratorState');
            dragClassification = {};
            dragStudentsData = [];
            dragTypeConfigs = JSON.parse(JSON.stringify(defaultDragTypeConfigs));
            renderDragStudentButtons();
            if (preview) preview.value = '';
            applyCardConfigsToDOM();
        }
    } else {
        // 沒有存檔時，使用預設卡片設定並確保畫面乾淨
        dragClassification = {};
        dragStudentsData = [];
        dragTypeConfigs = JSON.parse(JSON.stringify(defaultDragTypeConfigs));
        renderDragStudentButtons();
        if (preview) preview.value = '';
        applyCardConfigsToDOM();
    }
}