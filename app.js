/* ========================================================
   MFS Dashboard - Application Logic
   Market Fragmentation Score (MFS) for U.S. Pest Control
   ======================================================== */

(function () {
    'use strict';

    // ─── Configuration ───────────────────────────────────
    const STORAGE_KEY = 'mfs_industry_data_v4';
    const THEME_KEY = 'mfs_theme';
    const VIEW_KEY = 'mfs_view';

    // MFS grade thresholds (per PRD specification)
    const GRADES = [
        { min: 80, max: 100, label: 'Highly Fragmented',        color: 'var(--grade-green)',       bg: 'rgba(34,197,94,0.12)',   border: 'rgba(34,197,94,0.3)' },
        { min: 60, max: 79,  label: 'Moderately Fragmented',    color: 'var(--grade-light-green)', bg: 'rgba(134,239,172,0.12)', border: 'rgba(134,239,172,0.3)' },
        { min: 40, max: 59,  label: 'Mixed Consolidation',      color: 'var(--grade-yellow)',      bg: 'rgba(250,204,21,0.12)',  border: 'rgba(250,204,21,0.3)' },
        { min: 20, max: 39,  label: 'Highly Consolidated',      color: 'var(--grade-orange)',      bg: 'rgba(249,115,22,0.12)', border: 'rgba(249,115,22,0.3)' },
        { min: 0,  max: 19,  label: 'Dominated by Major Players', color: 'var(--grade-red)',       bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.3)' },
    ];

    const GRADE_INTERPRETATIONS = {
        'Highly Fragmented': 'The market is dominated by independent operators. No single group of firms controls a meaningful share of total revenue. Significant M&A runway exists.',
        'Moderately Fragmented': 'Large firms hold some market share, but independents still control the majority. Consolidation is ongoing but incomplete.',
        'Mixed Consolidation': 'The industry shows mixed consolidation. Top firms are gaining share via acquisitions, but a substantial independent segment remains. Roll-up opportunity is active.',
        'Highly Consolidated': 'Top firms control a significant portion of market revenue. Aggressive M&A activity (e.g., Rentokil-Terminix merger) has accelerated concentration. Independent operators face increasing competitive pressure.',
        'Dominated by Major Players': 'A small number of firms dominate the industry. Market entry barriers are high, independent share is minimal, and pricing power rests with major consolidators.',
    };

    // Years where data is estimated / projected (not yet reported)
    const ESTIMATE_YEARS = [2025, 2026];

    function yearLabel(year) {
        return ESTIMATE_YEARS.includes(year) ? `${year}E` : String(year);
    }

    // ─── Seed Data ───────────────────────────────────────
    // Total Revenue: NPMA / Specialty Consultants, LLC - "Strategic Analysis
    //   of the U.S. Structural Pest Control Industry" (annual reports)
    //   2018-2024: published NPMA figures; 2025-2026: projections
    // Top 5 / Top 100: Derived from PCT Top 100 rankings, Rollins 10-K (SEC),
    //   Rentokil Initial Annual Reports, Arrow/Massey/ABC fact sheets
    // Note: 2022 reflects Rentokil-Terminix merger (closed Oct 2022)
    // 2025E: Specialty Consultants "slightly more than 6%" growth projection
    // 2026E: Extrapolates ~5.8% industry growth with continued consolidation
    const SEED_DATA = [
        { year: 2018, totalRevenue: 8.97,  top5Revenue: 3.60, top100Revenue: 5.40 },
        { year: 2019, totalRevenue: 9.36,  top5Revenue: 3.90, top100Revenue: 5.72 },
        { year: 2020, totalRevenue: 9.63,  top5Revenue: 4.05, top100Revenue: 5.92 },
        { year: 2021, totalRevenue: 10.42, top5Revenue: 4.55, top100Revenue: 6.50 },
        { year: 2022, totalRevenue: 11.04, top5Revenue: 5.80, top100Revenue: 7.50 },
        { year: 2023, totalRevenue: 11.72, top5Revenue: 6.50, top100Revenue: 8.10 },
        { year: 2024, totalRevenue: 12.65, top5Revenue: 7.20, top100Revenue: 8.90 },
        { year: 2025, totalRevenue: 13.41, top5Revenue: 7.80, top100Revenue: 9.50 },
        { year: 2026, totalRevenue: 14.19, top5Revenue: 8.35, top100Revenue: 10.10 },
    ];

    // ─── Top 10 Firm Revenue Data (Est. U.S. Pest Control, USD Billions) ──
    // Estimated U.S. structural pest control revenue per firm.
    // These are NOT total company revenues - they are scoped to U.S. pest
    // control to be consistent with SEED_DATA (NPMA market definition).
    // Sources & methodology:
    //   Rollins: ~90% of 10-K revenue (excludes small international segment)
    //   Rentokil/Terminix: U.S. structural pest portion of N.A. segment
    //     (excludes hygiene, lawn, Canada); pre-2022 = Terminix standalone
    //   Others: PCT Top 100 U.S. pest control revenue rankings
    // Constraint: Top 5 each year sums to SEED_DATA.top5Revenue;
    //   Top 10 < SEED_DATA.top100Revenue (leaving room for firms 11-100)
    // 2025E-2026E: Projections based on growth trends
    const FIRM_DATA = {
        firms: [
            'Rollins (Orkin)',
            'Rentokil/Terminix',
            'Ecolab (Pest)',
            'Anticimex (N.Am.)',
            'Arrow Exterminators',
            'Aptive Environmental',
            'Massey Services',
            'ABC Home & Commercial',
            'Turner Pest Control',
            'HomeTeam Pest Defense',
        ],
        colors: [
            '#4F6DF5', // Rollins - blue
            '#EF4444', // Rentokil - red
            '#22C55E', // Ecolab - green
            '#F59E0B', // Anticimex - amber
            '#A78BFA', // Arrow - purple
            '#06B6D4', // Aptive - cyan
            '#F97316', // Massey - orange
            '#EC4899', // ABC - pink
            '#6366F1', // Turner - indigo
            '#14B8A6', // HomeTeam - teal
        ],
        // Est. U.S. pest control revenue per firm per year (USD Billions)
        years: {
            2018: [1.64, 1.22, 0.13, 0.08, 0.24, 0.14, 0.22, 0.28, 0.06, 0.11],
            2019: [1.82, 1.28, 0.14, 0.10, 0.26, 0.18, 0.24, 0.30, 0.06, 0.12],
            2020: [1.99, 1.26, 0.13, 0.12, 0.29, 0.23, 0.23, 0.28, 0.07, 0.12],
            2021: [2.22, 1.38, 0.16, 0.15, 0.33, 0.32, 0.25, 0.30, 0.08, 0.12],
            2022: [2.43, 2.34, 0.19, 0.18, 0.35, 0.38, 0.26, 0.30, 0.09, 0.12],
            2023: [2.75, 2.62, 0.22, 0.21, 0.33, 0.38, 0.25, 0.32, 0.10, 0.12],
            2024: [3.05, 2.90, 0.25, 0.24, 0.42, 0.48, 0.28, 0.37, 0.11, 0.13],
            2025: [3.30, 3.12, 0.27, 0.27, 0.46, 0.53, 0.30, 0.39, 0.12, 0.13],
            2026: [3.55, 3.29, 0.29, 0.30, 0.50, 0.58, 0.32, 0.43, 0.13, 0.14],
        },
    };

    // ─── State ───────────────────────────────────────────
    let data = [];
    let selectedYear = null;
    let currentView = 'percentage'; // 'percentage' | 'absolute'
    let charts = {};

    // ─── DOM References ──────────────────────────────────
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ─── Initialization ──────────────────────────────────
    function init() {
        loadData();
        initTheme();
        initView();
        bindEvents();
        populateYearSelector();
        renderDashboard();
        renderAdminTable();
    }

    // ─── Data Layer ──────────────────────────────────────
    function loadData() {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            try {
                data = JSON.parse(stored);
            } catch {
                data = [];
            }
        }
        if (!data || data.length === 0) {
            data = SEED_DATA.map(d => ({ ...d }));
            saveData();
        }
        data.sort((a, b) => a.year - b.year);
        // Select latest year by default
        selectedYear = data[data.length - 1].year;
    }

    function saveData() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    function calculate(entry) {
        const c5 = round1((entry.top5Revenue / entry.totalRevenue) * 100);
        const c100 = round1((entry.top100Revenue / entry.totalRevenue) * 100);
        const independentShare = round1(100 - c100);
        const mfs = round1((0.4 * (100 - c5)) + (0.6 * (100 - c100)));
        return { c5, c100, independentShare, mfs };
    }

    function getEntry(year) {
        return data.find(d => d.year === year) || null;
    }

    function getPreviousEntry(year) {
        const idx = data.findIndex(d => d.year === year);
        return idx > 0 ? data[idx - 1] : null;
    }

    function validate(entry) {
        const errors = [];
        if (!entry.year || entry.year < 2000 || entry.year > 2040) {
            errors.push('Year must be between 2000 and 2040.');
        }
        if (!entry.totalRevenue || entry.totalRevenue <= 0) {
            errors.push('Total Revenue must be positive.');
        }
        if (!entry.top5Revenue || entry.top5Revenue < 0) {
            errors.push('Top 5 Revenue cannot be negative.');
        }
        if (!entry.top100Revenue || entry.top100Revenue < 0) {
            errors.push('Top 100 Revenue cannot be negative.');
        }
        if (entry.top5Revenue > entry.totalRevenue) {
            errors.push('Top 5 Revenue cannot exceed Total Revenue.');
        }
        if (entry.top100Revenue > entry.totalRevenue) {
            errors.push('Top 100 Revenue cannot exceed Total Revenue.');
        }
        if (entry.top100Revenue < entry.top5Revenue) {
            errors.push('Top 100 Revenue must be ≥ Top 5 Revenue.');
        }
        return errors;
    }

    // ─── Helpers ─────────────────────────────────────────
    function round1(n) {
        return Math.round(n * 10) / 10;
    }

    function formatCurrency(billions) {
        if (billions >= 1) return `$${billions.toFixed(2)}B`;
        return `$${(billions * 1000).toFixed(0)}M`;
    }

    function formatPct(val) {
        return `${val.toFixed(1)}%`;
    }

    function getGrade(mfs) {
        return GRADES.find(g => mfs >= g.min && mfs <= g.max) || GRADES[GRADES.length - 1];
    }

    function yoyChange(current, previous) {
        if (previous === null || previous === undefined) return null;
        return round1(current - previous);
    }

    function yoyArrow(change) {
        if (change === null) return '';
        const sign = change > 0 ? '+' : '';
        const cls = change > 0 ? 'positive' : change < 0 ? 'negative' : 'neutral';
        const arrow = change > 0 ? '▲' : change < 0 ? '▼' : '■';
        return `<span class="kpi-yoy ${cls}">${arrow} ${sign}${change.toFixed(1)} pp YoY</span>`;
    }

    function yoyRevArrow(current, previous) {
        if (!previous) return '';
        const pctChange = round1(((current - previous) / previous) * 100);
        const sign = pctChange > 0 ? '+' : '';
        const cls = pctChange > 0 ? 'positive' : pctChange < 0 ? 'negative' : 'neutral';
        const arrow = pctChange > 0 ? '▲' : pctChange < 0 ? '▼' : '■';
        return `<span class="kpi-yoy ${cls}">${arrow} ${sign}${pctChange.toFixed(1)}% YoY</span>`;
    }

    // ─── Theme ───────────────────────────────────────────
    function initTheme() {
        const saved = localStorage.getItem(THEME_KEY);
        if (saved) {
            document.documentElement.setAttribute('data-theme', saved);
        }
    }

    function toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem(THEME_KEY, next);
        // Rebuild charts for theme colors
        rebuildAllCharts();
    }

    // ─── View Toggle ─────────────────────────────────────
    function initView() {
        const saved = localStorage.getItem(VIEW_KEY);
        if (saved) currentView = saved;
        updateViewButtons();
    }

    function setView(view) {
        currentView = view;
        localStorage.setItem(VIEW_KEY, view);
        updateViewButtons();
        renderDashboard();
    }

    function updateViewButtons() {
        $$('.view-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === currentView);
        });
    }

    // ─── Event Binding ───────────────────────────────────
    function bindEvents() {
        $('#themeToggle').addEventListener('click', toggleTheme);

        $$('.view-btn').forEach(btn => {
            btn.addEventListener('click', () => setView(btn.dataset.view));
        });

        $('#yearSelect').addEventListener('change', (e) => {
            selectedYear = parseInt(e.target.value);
            renderDashboard();
        });

        // Admin panel
        $('#adminToggle').addEventListener('click', () => {
            $('#adminOverlay').classList.add('active');
        });
        $('#adminClose').addEventListener('click', closeAdmin);
        $('#adminOverlay').addEventListener('click', (e) => {
            if (e.target === $('#adminOverlay')) closeAdmin();
        });

        // Admin form
        $('#adminForm').addEventListener('submit', handleAdminSubmit);

        // Keyboard shortcut to close admin
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeAdmin();
        });
    }

    function closeAdmin() {
        $('#adminOverlay').classList.remove('active');
    }

    // ─── Year Selector ───────────────────────────────────
    function populateYearSelector() {
        const select = $('#yearSelect');
        select.innerHTML = '';
        data.forEach(d => {
            const opt = document.createElement('option');
            opt.value = d.year;
            opt.textContent = ESTIMATE_YEARS.includes(d.year)
                ? `${d.year} (Est.)`
                : d.year;
            if (d.year === selectedYear) opt.selected = true;
            select.appendChild(opt);
        });
    }

    // ─── Main Render ─────────────────────────────────────
    function renderDashboard() {
        const entry = getEntry(selectedYear);
        if (!entry) return;

        const calc = calculate(entry);
        const prev = getPreviousEntry(selectedYear);
        const prevCalc = prev ? calculate(prev) : null;

        renderHero(calc, prevCalc);
        renderKPIs(entry, calc, prev, prevCalc);
        renderDonutChart(entry, calc);
        renderBarChart(entry, calc);
        renderTrendChart();
        renderGaugeChart(calc);
        renderFirmRankChart();
        renderFirmGrowthChart();
        renderFirmTimelineChart();

        // Update year labels on charts
        const yl = yearLabel(selectedYear);
        $('#donutYear').textContent = `FY ${yl}`;
        $('#barYear').textContent = `FY ${yl}`;
        $('#gaugeYear').textContent = `FY ${yl}`;
        $('#firmRankYear').textContent = `FY ${yl}`;
        $('#firmTrendYear').textContent = `FY ${yl}`;
    }

    // ─── Hero Section ────────────────────────────────────
    function renderHero(calc, prevCalc) {
        const grade = getGrade(calc.mfs);

        // Animate score
        animateValue($('#heroScore'), calc.mfs, 1);

        const badge = $('#heroBadge');
        badge.textContent = grade.label;
        badge.style.background = grade.bg;
        badge.style.color = grade.color;
        badge.style.border = `1px solid ${grade.border}`;

        $('#heroScore').style.color = grade.color;
        $('#heroInterpretation').textContent = GRADE_INTERPRETATIONS[grade.label];

        if (prevCalc) {
            const change = yoyChange(calc.mfs, prevCalc.mfs);
            const sign = change > 0 ? '+' : '';
            const arrow = change > 0 ? '▲' : change < 0 ? '▼' : '■';
            const cls = change > 0 ? 'positive' : change < 0 ? 'negative' : 'neutral';
            $('#heroYoY').innerHTML = `<span class="kpi-yoy ${cls}">${arrow} ${sign}${change.toFixed(1)} points vs ${yearLabel(selectedYear - 1)}</span>`;
        } else {
            $('#heroYoY').innerHTML = '';
        }
    }

    function animateValue(el, target, decimals) {
        const duration = 800;
        const start = parseFloat(el.textContent) || 0;
        const startTime = performance.now();

        function update(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = start + (target - start) * eased;
            el.textContent = current.toFixed(decimals);
            if (progress < 1) requestAnimationFrame(update);
        }
        requestAnimationFrame(update);
    }

    // ─── KPI Cards ───────────────────────────────────────
    function renderKPIs(entry, calc, prev, prevCalc) {
        // C5
        $('#kpiC5Value').textContent = formatPct(calc.c5);
        $('#kpiC5YoY').innerHTML = prevCalc ? yoyArrow(yoyChange(calc.c5, prevCalc.c5)) : '';
        $('#kpiC5Abs').textContent = currentView === 'absolute' ? formatCurrency(entry.top5Revenue) : '';

        // C100
        $('#kpiC100Value').textContent = formatPct(calc.c100);
        $('#kpiC100YoY').innerHTML = prevCalc ? yoyArrow(yoyChange(calc.c100, prevCalc.c100)) : '';
        $('#kpiC100Abs').textContent = currentView === 'absolute' ? formatCurrency(entry.top100Revenue) : '';

        // Independent
        $('#kpiIndepValue').textContent = formatPct(calc.independentShare);
        $('#kpiIndepYoY').innerHTML = prevCalc ? yoyArrow(yoyChange(calc.independentShare, prevCalc.independentShare)) : '';
        const indepRev = entry.totalRevenue - entry.top100Revenue;
        $('#kpiIndepAbs').textContent = currentView === 'absolute' ? formatCurrency(indepRev) : '';

        // Total Revenue
        $('#kpiRevenueValue').textContent = formatCurrency(entry.totalRevenue);
        $('#kpiRevenueYoY').innerHTML = prev ? yoyRevArrow(entry.totalRevenue, prev.totalRevenue) : '';
    }

    // ─── Chart: Donut ────────────────────────────────────
    function renderDonutChart(entry, calc) {
        const ctx = $('#donutChart');
        const other100 = round1(calc.c100 - calc.c5);
        const other100Rev = entry.top100Revenue - entry.top5Revenue;
        const indepRev = entry.totalRevenue - entry.top100Revenue;

        const chartData = {
            labels: ['Top 5 Firms', 'Firms 6-100', 'Independents'],
            datasets: [{
                data: currentView === 'absolute'
                    ? [entry.top5Revenue, other100Rev, indepRev]
                    : [calc.c5, other100, calc.independentShare],
                backgroundColor: [
                    getCSSVar('--c5-color'),
                    getCSSVar('--other100-color'),
                    getCSSVar('--indep-color'),
                ],
                borderWidth: 0,
                hoverOffset: 12,
            }]
        };

        if (charts.donut) {
            charts.donut.data = chartData;
            charts.donut.options.plugins.tooltip.callbacks.label = donutTooltip(entry, calc, other100, other100Rev, indepRev);
            charts.donut.update('active');
            return;
        }

        charts.donut = new Chart(ctx, {
            type: 'doughnut',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                layout: { padding: 10 },
                animation: { animateRotate: true, animateScale: true, duration: 800 },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: getCSSVar('--text-secondary'),
                            font: { family: "'Inter', sans-serif", size: 12, weight: 500 },
                            padding: 16,
                            usePointStyle: true,
                            pointStyleWidth: 10,
                        }
                    },
                    tooltip: {
                        backgroundColor: getCSSVar('--bg-card'),
                        titleColor: getCSSVar('--text-primary'),
                        bodyColor: getCSSVar('--text-secondary'),
                        borderColor: getCSSVar('--border'),
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8,
                        titleFont: { family: "'Inter', sans-serif", weight: 600, size: 13 },
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
                        callbacks: {
                            label: donutTooltip(entry, calc, other100, other100Rev, indepRev),
                        }
                    },
                    datalabels: {
                        color: '#fff',
                        font: { family: "'JetBrains Mono', monospace", weight: 700, size: 13 },
                        formatter: (val) => {
                            if (currentView === 'absolute') return formatCurrency(val);
                            return val.toFixed(1) + '%';
                        },
                        display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 5,
                    }
                }
            },
            plugins: [ChartDataLabels],
        });
    }

    function donutTooltip(entry, calc, other100, other100Rev, indepRev) {
        return function (context) {
            const idx = context.dataIndex;
            const labels = ['Top 5 Firms', 'Firms 6-100', 'Independents'];
            const pcts = [calc.c5, other100, calc.independentShare];
            const revs = [entry.top5Revenue, other100Rev, indepRev];
            return [
                `${labels[idx]}`,
                `Revenue: ${formatCurrency(revs[idx])}`,
                `Share: ${pcts[idx].toFixed(1)}%`,
                `Year: ${yearLabel(selectedYear)}`,
            ];
        };
    }

    // ─── Chart: Stacked Bar ──────────────────────────────
    function renderBarChart(entry, calc) {
        const ctx = $('#barChart');
        const other100 = round1(calc.c100 - calc.c5);
        const other100Rev = entry.top100Revenue - entry.top5Revenue;
        const indepRev = entry.totalRevenue - entry.top100Revenue;

        const isAbs = currentView === 'absolute';
        const vals = isAbs
            ? [entry.top5Revenue, other100Rev, indepRev]
            : [calc.c5, other100, calc.independentShare];

        const chartData = {
            labels: ['Market Share'],
            datasets: [
                {
                    label: 'Top 5 Firms',
                    data: [vals[0]],
                    backgroundColor: getCSSVar('--c5-color'),
                    barThickness: 48,
                },
                {
                    label: 'Firms 6-100',
                    data: [vals[1]],
                    backgroundColor: getCSSVar('--other100-color'),
                    barThickness: 48,
                },
                {
                    label: 'Independents',
                    data: [vals[2]],
                    backgroundColor: getCSSVar('--indep-color'),
                    barThickness: 48,
                }
            ]
        };

        // Build legend HTML
        const barLegend = $('#barLegend');
        barLegend.innerHTML = [
            { label: 'Top 5', color: getCSSVar('--c5-color'), val: isAbs ? formatCurrency(vals[0]) : formatPct(vals[0]) },
            { label: 'Firms 6-100', color: getCSSVar('--other100-color'), val: isAbs ? formatCurrency(vals[1]) : formatPct(vals[1]) },
            { label: 'Independents', color: getCSSVar('--indep-color'), val: isAbs ? formatCurrency(vals[2]) : formatPct(vals[2]) },
        ].map(l => `<span class="legend-item"><span class="legend-dot" style="background:${l.color}"></span>${l.label}: ${l.val}</span>`).join('');

        if (charts.bar) {
            charts.bar.data = chartData;
            charts.bar.options.scales.x.max = isAbs ? entry.totalRevenue : 100;
            charts.bar.update('active');
            return;
        }

        charts.bar = new Chart(ctx, {
            type: 'bar',
            data: chartData,
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 800 },
                scales: {
                    x: {
                        stacked: true,
                        max: isAbs ? entry.totalRevenue : 100,
                        grid: { display: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 11 },
                            callback: (val) => isAbs ? formatCurrency(val) : val + '%',
                        },
                        border: { display: false },
                    },
                    y: {
                        stacked: true,
                        display: false,
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: getCSSVar('--bg-card'),
                        titleColor: getCSSVar('--text-primary'),
                        bodyColor: getCSSVar('--text-secondary'),
                        borderColor: getCSSVar('--border'),
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8,
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
                        callbacks: {
                            label: (ctx) => {
                                const val = ctx.raw;
                                return `${ctx.dataset.label}: ${isAbs ? formatCurrency(val) : formatPct(val)}`;
                            }
                        }
                    },
                    datalabels: {
                        color: '#fff',
                        font: { family: "'JetBrains Mono', monospace", weight: 700, size: 12 },
                        formatter: (val) => {
                            if (isAbs) return formatCurrency(val);
                            return val.toFixed(1) + '%';
                        },
                        display: (ctx) => {
                            const total = isAbs ? entry.totalRevenue : 100;
                            return ctx.dataset.data[ctx.dataIndex] / total > 0.06;
                        },
                        anchor: 'center',
                    }
                }
            },
            plugins: [ChartDataLabels],
        });
    }

    // ─── Chart: Trend Line ───────────────────────────────
    function renderTrendChart() {
        const ctx = $('#trendChart');
        const years = data.map(d => yearLabel(d.year));
        const c5s = data.map(d => calculate(d).c5);
        const c100s = data.map(d => calculate(d).c100);
        const mfss = data.map(d => calculate(d).mfs);

        const chartData = {
            labels: years,
            datasets: [
                {
                    label: 'C5 (%)',
                    data: c5s,
                    borderColor: getCSSVar('--c5-color'),
                    backgroundColor: hexToRGBA(getCSSVar('--c5-color'), 0.1),
                    fill: false,
                    tension: 0.35,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    pointBackgroundColor: getCSSVar('--c5-color'),
                    pointBorderColor: getCSSVar('--bg-card'),
                    pointBorderWidth: 2,
                    borderWidth: 2.5,
                },
                {
                    label: 'C100 (%)',
                    data: c100s,
                    borderColor: getCSSVar('--c100-color'),
                    backgroundColor: hexToRGBA(getCSSVar('--c100-color'), 0.1),
                    fill: false,
                    tension: 0.35,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    pointBackgroundColor: getCSSVar('--c100-color'),
                    pointBorderColor: getCSSVar('--bg-card'),
                    pointBorderWidth: 2,
                    borderWidth: 2.5,
                },
                {
                    label: 'MFS',
                    data: mfss,
                    borderColor: getCSSVar('--mfs-color'),
                    backgroundColor: hexToRGBA(getCSSVar('--mfs-color'), 0.08),
                    fill: true,
                    tension: 0.35,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    pointBackgroundColor: getCSSVar('--mfs-color'),
                    pointBorderColor: getCSSVar('--bg-card'),
                    pointBorderWidth: 2,
                    borderWidth: 2.5,
                }
            ]
        };

        if (charts.trend) {
            charts.trend.data = chartData;
            charts.trend.update('active');
            return;
        }

        charts.trend = new Chart(ctx, {
            type: 'line',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 800 },
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                scales: {
                    x: {
                        grid: { color: getCSSVar('--border'), drawBorder: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 11, weight: 500 },
                        },
                        border: { display: false },
                    },
                    y: {
                        min: 0,
                        max: 100,
                        grid: { color: getCSSVar('--border'), drawBorder: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 11 },
                            callback: (val) => val + '%',
                            stepSize: 20,
                        },
                        border: { display: false },
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: getCSSVar('--bg-card'),
                        titleColor: getCSSVar('--text-primary'),
                        bodyColor: getCSSVar('--text-secondary'),
                        borderColor: getCSSVar('--border'),
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8,
                        titleFont: { family: "'Inter', sans-serif", weight: 600, size: 13 },
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
                        callbacks: {
                            label: (ctx) => `${ctx.dataset.label}: ${ctx.raw.toFixed(1)}%`,
                        }
                    },
                    datalabels: { display: false },
                }
            }
        });
    }

    // ─── Chart: Gauge ────────────────────────────────────
    function renderGaugeChart(calc) {
        const ctx = $('#gaugeChart');
        const mfs = calc.mfs;

        // Gauge: value arc + remaining arc
        const gaugeValue = mfs;
        const gaugeRemain = 100 - mfs;

        // Color segments for the background arc
        const segmentColors = [
            'rgba(239,68,68,0.2)',    // 0-20 red
            'rgba(249,115,22,0.2)',   // 20-40 orange
            'rgba(250,204,21,0.2)',   // 40-60 yellow
            'rgba(134,239,172,0.2)',  // 60-80 light green
            'rgba(34,197,94,0.2)',    // 80-100 green
        ];

        // Determine which color to use for the filled portion based on grade
        let fillColor;
        if (mfs >= 80) fillColor = '#22C55E';
        else if (mfs >= 60) fillColor = '#86EFAC';
        else if (mfs >= 40) fillColor = '#FACC15';
        else if (mfs >= 20) fillColor = '#F97316';
        else fillColor = '#EF4444';

        const chartData = {
            datasets: [
                {
                    data: [gaugeValue, gaugeRemain],
                    backgroundColor: [fillColor, getCSSVar('--kpi-bar-bg')],
                    borderWidth: 0,
                    circumference: 180,
                    rotation: 270,
                },
                // Background segments
                {
                    data: [20, 20, 20, 20, 20],
                    backgroundColor: segmentColors,
                    borderWidth: 0,
                    circumference: 180,
                    rotation: 270,
                    weight: 0.4,
                }
            ]
        };

        $('#gaugeValue').textContent = mfs.toFixed(1);
        $('#gaugeValue').style.color = fillColor;

        if (charts.gauge) {
            charts.gauge.data = chartData;
            charts.gauge.update('active');
            return;
        }

        charts.gauge = new Chart(ctx, {
            type: 'doughnut',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '72%',
                animation: { animateRotate: true, duration: 1000 },
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: false },
                    datalabels: { display: false },
                }
            }
        });
    }

    // ─── Chart: Firm Rank (Horizontal Bar) ─────────────
    function renderFirmRankChart() {
        const ctx = $('#firmRankChart');
        const yearData = FIRM_DATA.years[selectedYear];
        if (!yearData) return;

        // Build array of {name, revenue, color} sorted by revenue desc
        const firms = FIRM_DATA.firms.map((name, i) => ({
            name,
            revenue: yearData[i] || 0,
            color: FIRM_DATA.colors[i],
        })).sort((a, b) => b.revenue - a.revenue);

        const chartData = {
            labels: firms.map(f => f.name),
            datasets: [{
                data: firms.map(f => f.revenue),
                backgroundColor: firms.map(f => f.color),
                borderWidth: 0,
                borderRadius: 4,
                barThickness: 26,
            }]
        };

        if (charts.firmRank) {
            charts.firmRank.data = chartData;
            charts.firmRank.update('active');
            return;
        }

        charts.firmRank = new Chart(ctx, {
            type: 'bar',
            data: chartData,
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 800 },
                scales: {
                    x: {
                        grid: { color: getCSSVar('--border'), drawBorder: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 10 },
                            callback: (val) => '$' + val.toFixed(1) + 'B',
                        },
                        border: { display: false },
                    },
                    y: {
                        grid: { display: false },
                        ticks: {
                            color: getCSSVar('--text-primary'),
                            font: { family: "'Inter', sans-serif", size: 11, weight: 500 },
                        },
                        border: { display: false },
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: getCSSVar('--bg-card'),
                        titleColor: getCSSVar('--text-primary'),
                        bodyColor: getCSSVar('--text-secondary'),
                        borderColor: getCSSVar('--border'),
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8,
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
                        callbacks: {
                            label: (ctx) => `Revenue: $${ctx.raw.toFixed(2)}B`,
                        }
                    },
                    datalabels: {
                        color: '#fff',
                        font: { family: "'JetBrains Mono', monospace", weight: 700, size: 10 },
                        anchor: 'center',
                        formatter: (val) => '$' + val.toFixed(2) + 'B',
                        display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0.15,
                    }
                }
            },
            plugins: [ChartDataLabels],
        });
    }

    // ─── Chart: Firm YoY Growth (Bar) ────────────────────
    function renderFirmGrowthChart() {
        const ctx = $('#firmTrendChart');
        const yearData = FIRM_DATA.years[selectedYear];
        const prevYearData = FIRM_DATA.years[selectedYear - 1];
        if (!yearData) return;

        // Calculate YoY growth % for each firm
        const firms = FIRM_DATA.firms.map((name, i) => {
            const current = yearData[i] || 0;
            const prev = prevYearData ? (prevYearData[i] || 0) : 0;
            const growth = prev > 0 ? ((current - prev) / prev) * 100 : 0;
            return { name, growth: round1(growth), color: FIRM_DATA.colors[i] };
        }).sort((a, b) => b.growth - a.growth);

        const chartData = {
            labels: firms.map(f => f.name),
            datasets: [{
                data: firms.map(f => f.growth),
                backgroundColor: firms.map(f => f.growth >= 0 ? f.color : getCSSVar('--grade-red')),
                borderWidth: 0,
                borderRadius: 4,
                barThickness: 26,
            }]
        };

        if (charts.firmGrowth) {
            charts.firmGrowth.data = chartData;
            charts.firmGrowth.update('active');
            return;
        }

        charts.firmGrowth = new Chart(ctx, {
            type: 'bar',
            data: chartData,
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 800 },
                scales: {
                    x: {
                        grid: { color: getCSSVar('--border'), drawBorder: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 10 },
                            callback: (val) => val + '%',
                        },
                        border: { display: false },
                    },
                    y: {
                        grid: { display: false },
                        ticks: {
                            color: getCSSVar('--text-primary'),
                            font: { family: "'Inter', sans-serif", size: 11, weight: 500 },
                        },
                        border: { display: false },
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: getCSSVar('--bg-card'),
                        titleColor: getCSSVar('--text-primary'),
                        bodyColor: getCSSVar('--text-secondary'),
                        borderColor: getCSSVar('--border'),
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8,
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
                        callbacks: {
                            label: (ctx) => {
                                const sign = ctx.raw >= 0 ? '+' : '';
                                return `YoY Growth: ${sign}${ctx.raw.toFixed(1)}%`;
                            },
                        }
                    },
                    datalabels: {
                        color: (ctx) => {
                            const val = ctx.dataset.data[ctx.dataIndex];
                            return val >= 8 ? '#fff' : getCSSVar('--text-primary');
                        },
                        font: { family: "'JetBrains Mono', monospace", weight: 700, size: 10 },
                        anchor: (ctx) => {
                            const val = ctx.dataset.data[ctx.dataIndex];
                            return val >= 8 ? 'center' : 'end';
                        },
                        align: (ctx) => {
                            const val = ctx.dataset.data[ctx.dataIndex];
                            return val >= 8 ? 'center' : 'right';
                        },
                        formatter: (val) => {
                            const sign = val >= 0 ? '+' : '';
                            return sign + val.toFixed(1) + '%';
                        },
                        display: true,
                    }
                }
            },
            plugins: [ChartDataLabels],
        });
    }

    // ─── Chart: Firm Timeline (Multi-line) ───────────────
    function renderFirmTimelineChart() {
        const ctx = $('#firmTimelineChart');
        const allYears = Object.keys(FIRM_DATA.years).map(Number).sort((a, b) => a - b);
        const allYearLabels = allYears.map(y => yearLabel(y));

        const datasets = FIRM_DATA.firms.map((name, i) => ({
            label: name,
            data: allYears.map(y => FIRM_DATA.years[y] ? FIRM_DATA.years[y][i] : null),
            borderColor: FIRM_DATA.colors[i],
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            tension: 0.3,
            pointRadius: 4,
            pointHoverRadius: 7,
            pointBackgroundColor: FIRM_DATA.colors[i],
            pointBorderColor: getCSSVar('--bg-card'),
            pointBorderWidth: 2,
        }));

        const chartData = { labels: allYearLabels, datasets };

        // Build legend
        const legendEl = $('#firmTimelineLegend');
        legendEl.innerHTML = FIRM_DATA.firms.map((name, i) =>
            `<span class="legend-item"><span class="legend-dot" style="background:${FIRM_DATA.colors[i]}"></span>${name}</span>`
        ).join('');

        if (charts.firmTimeline) {
            charts.firmTimeline.data = chartData;
            charts.firmTimeline.update('active');
            return;
        }

        charts.firmTimeline = new Chart(ctx, {
            type: 'line',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 800 },
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                scales: {
                    x: {
                        grid: { color: getCSSVar('--border'), drawBorder: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 11, weight: 500 },
                        },
                        border: { display: false },
                    },
                    y: {
                        grid: { color: getCSSVar('--border'), drawBorder: false },
                        ticks: {
                            color: getCSSVar('--text-muted'),
                            font: { family: "'JetBrains Mono', monospace", size: 11 },
                            callback: (val) => '$' + val.toFixed(1) + 'B',
                        },
                        border: { display: false },
                        beginAtZero: true,
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: getCSSVar('--bg-card'),
                        titleColor: getCSSVar('--text-primary'),
                        bodyColor: getCSSVar('--text-secondary'),
                        borderColor: getCSSVar('--border'),
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8,
                        titleFont: { family: "'Inter', sans-serif", weight: 600, size: 13 },
                        bodyFont: { family: "'JetBrains Mono', monospace", size: 11 },
                        callbacks: {
                            label: (ctx) => `${ctx.dataset.label}: $${ctx.raw.toFixed(2)}B`,
                        }
                    },
                    datalabels: { display: false },
                }
            }
        });
    }

    // ─── Admin Panel ─────────────────────────────────────
    function handleAdminSubmit(e) {
        e.preventDefault();
        const validation = $('#formValidation');

        const entry = {
            year: parseInt($('#inputYear').value),
            totalRevenue: parseFloat($('#inputTotalRevenue').value),
            top5Revenue: parseFloat($('#inputTop5Revenue').value),
            top100Revenue: parseFloat($('#inputTop100Revenue').value),
        };

        const errors = validate(entry);
        if (errors.length > 0) {
            validation.className = 'form-validation error';
            validation.textContent = errors[0];
            return;
        }

        // Upsert
        const idx = data.findIndex(d => d.year === entry.year);
        if (idx >= 0) {
            data[idx] = entry;
        } else {
            data.push(entry);
        }
        data.sort((a, b) => a.year - b.year);
        saveData();

        selectedYear = entry.year;
        populateYearSelector();
        renderDashboard();
        renderAdminTable();

        validation.className = 'form-validation success';
        validation.textContent = `✓ Data for ${entry.year} saved successfully.`;

        // Reset form
        $('#adminForm').reset();

        setTimeout(() => {
            validation.textContent = '';
            validation.className = 'form-validation';
        }, 3000);
    }

    function renderAdminTable() {
        const tbody = $('#adminTableBody');
        tbody.innerHTML = '';

        data.forEach(entry => {
            const calc = calculate(entry);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${yearLabel(entry.year)}</td>
                <td>${formatCurrency(entry.totalRevenue)}</td>
                <td>${formatCurrency(entry.top5Revenue)}</td>
                <td>${formatCurrency(entry.top100Revenue)}</td>
                <td>${calc.c5.toFixed(1)}%</td>
                <td>${calc.c100.toFixed(1)}%</td>
                <td>${calc.independentShare.toFixed(1)}%</td>
                <td>${calc.mfs.toFixed(1)}</td>
                <td><button class="btn-delete" data-year="${entry.year}">Delete</button></td>
            `;
            tbody.appendChild(tr);
        });

        // Bind delete buttons
        $$('.btn-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                const year = parseInt(btn.dataset.year);
                if (data.length <= 1) {
                    alert('Cannot delete the last data entry.');
                    return;
                }
                data = data.filter(d => d.year !== year);
                saveData();
                if (selectedYear === year) {
                    selectedYear = data[data.length - 1].year;
                }
                populateYearSelector();
                renderDashboard();
                renderAdminTable();
            });
        });
    }

    // ─── Rebuild Charts (Theme Change) ───────────────────
    function rebuildAllCharts() {
        Object.values(charts).forEach(c => c.destroy());
        charts = {};
        renderDashboard();
    }

    // ─── Utility: Get CSS Variable Value ─────────────────
    function getCSSVar(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function hexToRGBA(color, alpha) {
        // If already rgb/rgba, extract
        if (color.startsWith('rgb')) {
            return color.replace(')', `, ${alpha})`).replace('rgb(', 'rgba(');
        }
        // If hex
        if (color.startsWith('#')) {
            const r = parseInt(color.slice(1, 3), 16);
            const g = parseInt(color.slice(3, 5), 16);
            const b = parseInt(color.slice(5, 7), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return color;
    }

    // ─── Boot ────────────────────────────────────────────
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
