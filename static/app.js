/* =====================================================================
   STOCK SCREENER DASHBOARD - CORE JS LOGIC
   ===================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    
    // 1. DOM Elements
    const runScreenerBtn = document.getElementById('run-screener-btn');
    const accumulationSelect = document.getElementById('accumulation-select');
    const liquidityToggle = document.getElementById('liquidity-toggle');
    
    const statTotalScanned = document.getElementById('stat-total-scanned');
    const statPassedScreening = document.getElementById('stat-passed-screening');
    const statLastUpdated = document.getElementById('stat-last-updated');
    
    const searchBar = document.getElementById('search-bar');
    const copyTickersBtn = document.getElementById('copy-tickers-btn');
    
    const screenerTable = document.getElementById('screener-table');
    const screenerTableBody = document.getElementById('screener-table-body');
    
    const loadingSpinner = document.getElementById('loading-spinner');
    const emptyState = document.getElementById('empty-state');
    
    const toastNotification = document.getElementById('toast-notification');
    const toastMessage = document.getElementById('toast-message');

    // 2. Global State
    let screenedStocksList = []; // Menyimpan data hasil screening di memory client
    let currentSortColumn = 'dn-0'; // Default diurutkan berdasarkan kolom dn-0 (akumulasi terbaru)
    let currentSortDirection = 'desc'; // Default urutan menurun (terbesar ke terkecil)

    // Set visual state awal untuk default header (dn-0 desc)
    const defaultSortHeader = document.querySelector('.data-table th[data-sort="dn-0"]');
    if (defaultSortHeader) {
        defaultSortHeader.classList.add('sort-desc');
    }

    // 3. Helper: Mengekstrak Ticker Murni dari Response HTML NeoBDM
    function extractTicker(rawSymbol) {
        if (!rawSymbol) return '';
        // Jika data bukan HTML (misal teks biasa), langsung kembalikan
        if (!rawSymbol.includes('<')) return rawSymbol.trim();
        
        try {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = rawSymbol;
            
            // Cari elemen <a> terakhir yang biasanya berisi kode saham bersih
            const links = tempDiv.querySelectorAll('a');
            if (links.length > 0) {
                return links[links.length - 1].textContent.trim();
            }
            return tempDiv.textContent.trim();
        } catch (e) {
            console.error('Gagal mengekstrak ticker:', e);
            return rawSymbol;
        }
    }

    // 4. Helper: Membuat Badge Desain untuk Angka Accum
    function createAccumBadge(val) {
        if (val === undefined || val === null || isNaN(val)) {
            return '<span class="badge neutral">-</span>';
        }
        
        const num = parseFloat(val);
        if (num > 0) {
            return `<span class="badge green">+${num.toFixed(1)}</span>`;
        } else if (num < 0) {
            return `<span class="badge red">${num.toFixed(1)}</span>`;
        } else {
            return `<span class="badge neutral">0.0</span>`;
        }
    }

    // Helper: Membuat Badge Desain untuk Persentase Perubahan Harga
    function createPriceChangeBadge(val) {
        if (val === undefined || val === null || isNaN(val)) {
            return '<span class="change-badge neutral">0.00%</span>';
        }
        
        const num = parseFloat(val);
        if (num > 0) {
            return `<span class="change-badge positive">+${num.toFixed(2)}%</span>`;
        } else if (num < 0) {
            return `<span class="change-badge negative">${num.toFixed(2)}%</span>`;
        } else {
            return `<span class="change-badge neutral">0.00%</span>`;
        }
    }

    // 5. Toast Notification Handler
    function showToast(message) {
        toastMessage.textContent = message;
        toastNotification.classList.remove('hidden');
        
        // Sembunyikan otomatis setelah 3 detik
        setTimeout(() => {
            toastNotification.classList.add('hidden');
        }, 3000);
    }

    // 6. Action: Render Data ke Tabel
    function renderTable(stocks) {
        screenerTableBody.innerHTML = '';
        
        if (stocks.length === 0) {
            screenerTable.classList.add('hidden');
            emptyState.classList.remove('hidden');
            copyTickersBtn.disabled = true;
            return;
        }
        
        emptyState.classList.add('hidden');
        screenerTable.classList.remove('hidden');
        copyTickersBtn.disabled = false;
        
        stocks.forEach((stock, index) => {
            const cleanTicker = extractTicker(stock.symbol);
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><span style="color: var(--text-muted); font-weight: 600;">${index + 1}</span></td>
                <td>
                    <a href="https://neobdm.tech/stock_detail/${cleanTicker}" target="_blank" class="ticker-link" title="Buka Detail di NeoBDM">
                        ${cleanTicker}
                    </a>
                </td>
                <td>
                    <span class="liquid-badge">Liquid</span>
                </td>
                <td>
                    <span style="font-family: var(--font-display); font-weight: 600;">Rp ${parseInt(stock.price || 0).toLocaleString('id-ID')}</span>
                </td>
                <td>
                    ${createPriceChangeBadge(stock['%1d'])}
                </td>
                <td>${createAccumBadge(stock['dn-0'])}</td>
                <td>${createAccumBadge(stock['dn-1'])}</td>
                <td>${createAccumBadge(stock['dn-2'])}</td>
                <td>${createAccumBadge(stock['dn-3'])}</td>
                <td>
                    <div style="display: flex; gap: 14px; align-items: center;">
                        <a href="https://neobdm.tech/stock_detail/${cleanTicker}" target="_blank" class="action-btn-link" title="Cek Broker Summary di NeoBDM">
                            <span>NeoBDM</span>
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                        </a>
                        <a href="https://stockbit.com/symbol/${cleanTicker}" target="_blank" class="action-btn-link" style="color: var(--accent-emerald); text-shadow: 0 0 8px rgba(16, 185, 129, 0.25);" title="Cek Broker Summary di Stockbit">
                            <span>Stockbit</span>
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                        </a>
                    </div>
                </td>
            `;
            screenerTableBody.appendChild(tr);
        });
    }

    // 7. Action: Hit API untuk Tarik & Screen Data Saham
    async function runScreener() {
        // Tampilkan State Loading
        loadingSpinner.classList.remove('hidden');
        emptyState.classList.add('hidden');
        screenerTable.classList.add('hidden');
        runScreenerBtn.disabled = true;
        copyTickersBtn.disabled = true;
        
        const mode_akumulasi = accumulationSelect.value;
        const hanya_likuid = liquidityToggle.checked;
        
        try {
            const response = await fetch('/api/screen', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    mode_akumulasi: mode_akumulasi,
                    hanya_likuid: hanya_likuid
                })
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                screenedStocksList = result.data || [];
                
                // Update Dashboard Stats
                statTotalScanned.textContent = result.total_scanned;
                statPassedScreening.textContent = screenedStocksList.length;
                
                const now = new Date();
                statLastUpdated.textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
                
                // Jalankan Filter Gabungan & Render Tabel
                applyFilters();
                showToast("Data Saham Berhasil Di-screening!");
            } else {
                alert(`Gagal memproses screening: ${result.error}`);
                emptyState.classList.remove('hidden');
            }
            
        } catch (error) {
            console.error('Error saat screening:', error);
            alert(`Koneksi terputus atau server error: ${error.message}`);
            emptyState.classList.remove('hidden');
        } finally {
            // Sembunyikan Loading State
            loadingSpinner.classList.add('hidden');
            runScreenerBtn.disabled = false;
        }
    }

    // 8. Action: Filter Gabungan Real-time (Search + Harga Min/Max + Accum Harian + Sorting)
    function applyFilters() {
        const query = searchBar.value.toUpperCase().trim();
        
        // Ambil nilai filter volume akumulasi (3 hari berturut-turut >= 2 Miliar)
        const volumeFilterActive = document.getElementById('volume-toggle').checked;
        
        // Ambil nilai filter lanjutan
        const minPrice = parseFloat(document.getElementById('price-min').value) || null;
        const maxPrice = parseFloat(document.getElementById('price-max').value) || null;
        
        const minDn0 = parseFloat(document.getElementById('accum-dn0').value) || null;
        const minDn1 = parseFloat(document.getElementById('accum-dn1').value) || null;
        const minDn2 = parseFloat(document.getElementById('accum-dn2').value) || null;
        const minDn3 = parseFloat(document.getElementById('accum-dn3').value) || null;
        
        // Saring data di memori lokal
        let filtered = screenedStocksList.filter(stock => {
            // a. Pencarian Kode Ticker
            const cleanTicker = extractTicker(stock.symbol).toUpperCase();
            if (query && !cleanTicker.includes(query)) {
                return false;
            }
            
            // b. Filter Harga Saham (Min & Max)
            const price = parseFloat(stock.price) || 0;
            if (minPrice !== null && price < minPrice) return false;
            if (maxPrice !== null && price > maxPrice) return false;
            
            // c. Filter Akumulasi Harian (dn-0 sampai dn-3)
            const dn0 = parseFloat(stock['dn-0']) || 0;
            if (minDn0 !== null && dn0 < minDn0) return false;
            
            const dn1 = parseFloat(stock['dn-1']) || 0;
            if (minDn1 !== null && dn1 < minDn1) return false;
            
            const dn2 = parseFloat(stock['dn-2']) || 0;
            if (minDn2 !== null && dn2 < minDn2) return false;
            
            const dn3 = parseFloat(stock['dn-3']) || 0;
            if (minDn3 !== null && dn3 < minDn3) return false;
            
            // d. Filter Volume Akumulasi (Min. 3 Hari Berturut-turut >= 2 Miliar)
            if (volumeFilterActive) {
                if (dn0 < 2.0 || dn1 < 2.0 || dn2 < 2.0) {
                    return false;
                }
            }
            
            return true;
        });
        
        // d. Pengurutan Data (Sorting)
        if (currentSortColumn) {
            filtered.sort((a, b) => {
                let valA = a[currentSortColumn];
                let valB = b[currentSortColumn];
                
                // Urutkan kolom string (symbol/ticker)
                if (currentSortColumn === 'symbol') {
                    valA = extractTicker(valA);
                    valB = extractTicker(valB);
                    return currentSortDirection === 'asc' 
                        ? valA.localeCompare(valB) 
                        : valB.localeCompare(valA);
                }
                
                // Urutkan kolom numerik (price, dn-0, dn-1, etc.)
                valA = parseFloat(valA) || 0;
                valB = parseFloat(valB) || 0;
                
                if (valA < valB) return currentSortDirection === 'asc' ? -1 : 1;
                if (valA > valB) return currentSortDirection === 'asc' ? 1 : -1;
                return 0;
            });
        }
        
        // Render data yang sudah difilter dan diurutkan
        renderTable(filtered);
        
        // Perbarui jumlah lolos screening secara dinamis
        statPassedScreening.textContent = filtered.length;
    }

    // 9. Action: Copy Semua Ticker ke Clipboard (Sesuai filter aktif)
    copyTickersBtn.addEventListener('click', () => {
        // Ambil elemen tabel body yang saat ini terlihat untuk dicopy saja
        const visibleRows = screenerTableBody.querySelectorAll('tr');
        if (visibleRows.length === 0) return;
        
        const tickers = [];
        visibleRows.forEach(row => {
            const tickerLink = row.querySelector('.ticker-link');
            if (tickerLink) {
                tickers.push(tickerLink.textContent.trim());
            }
        });
        
        const tickerList = tickers.join(', ');
        
        navigator.clipboard.writeText(tickerList).then(() => {
            showToast(`Berhasil menyalin ${tickers.length} ticker saham ke Clipboard!`);
        }).catch(err => {
            console.error('Gagal menyalin:', err);
            // Fallback jika Clipboard API gagal
            const el = document.createElement('textarea');
            el.value = tickerList;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            document.body.removeChild(el);
            showToast("Berhasil menyalin ticker (Fallback)!");
        });
    });

    // 10. Action: Collapsible Toggle untuk Filter Lanjutan
    const toggleHeader = document.getElementById('toggle-advanced-filters');
    const advancedContent = document.getElementById('advanced-filters-content');
    const toggleIcon = toggleHeader.querySelector('.toggle-icon');
    
    toggleHeader.addEventListener('click', () => {
        const isOpen = advancedContent.classList.contains('open');
        if (!isOpen) {
            advancedContent.classList.add('open');
            advancedContent.style.maxHeight = advancedContent.scrollHeight + 'px';
            toggleIcon.style.transform = 'rotate(180deg)';
        } else {
            advancedContent.classList.remove('open');
            advancedContent.style.maxHeight = '0';
            toggleIcon.style.transform = 'rotate(0deg)';
        }
    });

    // 11. Action: Reset Filter Lanjutan
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    resetFiltersBtn.addEventListener('click', () => {
        document.getElementById('price-min').value = '';
        document.getElementById('price-max').value = '';
        document.getElementById('accum-dn0').value = '';
        document.getElementById('accum-dn1').value = '';
        document.getElementById('accum-dn2').value = '';
        document.getElementById('accum-dn3').value = '';
        
        applyFilters();
        showToast("Filter lanjutan berhasil di-reset!");
    });

    // 12. Action: Bind Click untuk Sorting Kolom
    document.querySelectorAll('.data-table th.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const column = th.getAttribute('data-sort');
            
            if (currentSortColumn === column) {
                // Toggle arah sorting jika kolom yang sama diklik
                currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
            } else {
                // Kolom baru, default ke desc untuk harga/akumulasi (mencari nilai tertinggi terlebih dahulu)
                currentSortColumn = column;
                currentSortDirection = column === 'symbol' ? 'asc' : 'desc';
            }
            
            // Perbarui class visual indikator sorting
            document.querySelectorAll('.data-table th.sortable').forEach(header => {
                header.classList.remove('sort-asc', 'sort-desc');
            });
            th.classList.add(currentSortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
            
            // Terapkan filter & sorting ulang
            applyFilters();
        });
    });

    // 13. Bind Event Listeners Lainnya
    runScreenerBtn.addEventListener('click', runScreener);
    searchBar.addEventListener('input', applyFilters);
    document.getElementById('volume-toggle').addEventListener('change', applyFilters);
    
    // Bind input event untuk seluruh filter lanjutan agar instan & responsif
    document.getElementById('price-min').addEventListener('input', applyFilters);
    document.getElementById('price-max').addEventListener('input', applyFilters);
    document.getElementById('accum-dn0').addEventListener('input', applyFilters);
    document.getElementById('accum-dn1').addEventListener('input', applyFilters);
    document.getElementById('accum-dn2').addEventListener('input', applyFilters);
    document.getElementById('accum-dn3').addEventListener('input', applyFilters);
    
});
