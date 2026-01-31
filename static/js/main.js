// Global state
let selectedConversionType = 'csv_to_json';
let selectedFile = null;

// Conversion type metadata
const conversionMeta = {
    'csv_to_json': {
        icon: '📊',
        text: 'CSV → JSON',
        accept: ['.csv'],
        acceptText: 'CSV files'
    },
    'json_to_csv': {
        icon: '📋',
        text: 'JSON → CSV',
        accept: ['.json'],
        acceptText: 'JSON files'
    },
    'excel_to_json': {
        icon: '📈',
        text: 'Excel → JSON',
        accept: ['.xlsx', '.xls'],
        acceptText: 'Excel files (.xlsx, .xls)'
    },
    'xml_to_json': {
        icon: '🏷️',
        text: 'XML → JSON',
        accept: ['.xml'],
        acceptText: 'XML files'
    },
    'csv_to_sql': {
        icon: '🗄️',
        text: 'CSV → SQL',
        accept: ['.csv'],
        acceptText: 'CSV files'
    }
};

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileSelected = document.getElementById('fileSelected');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const convertBtnContainer = document.getElementById('convertBtnContainer');
const resultDiv = document.getElementById('result');
const errorDiv = document.getElementById('error');
const tableNameInput = document.getElementById('tableNameInput');
const conversionOptions = document.querySelectorAll('.conversion-option');
const selectedConversion = document.getElementById('selectedConversion');
const uploadInfo = document.getElementById('uploadInfo');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeConversionOptions();
    initializeUploadArea();
    updateSelectedConversionDisplay();
});

// Conversion Type Selection
function initializeConversionOptions() {
    conversionOptions.forEach(option => {
        option.addEventListener('click', () => {
            // Remove active class from all options
            conversionOptions.forEach(opt => opt.classList.remove('active'));
            
            // Add active class to clicked option
            option.classList.add('active');
            
            // Update selected conversion type
            selectedConversionType = option.dataset.type;
            
            // Update display
            updateSelectedConversionDisplay();
            
            // Show/hide table name input for CSV to SQL
            if (selectedConversionType === 'csv_to_sql') {
                tableNameInput.style.display = 'block';
            } else {
                tableNameInput.style.display = 'none';
            }
            
            // Reset file input and results
            resetUpload();
            
            // Update accepted file types
            updateAcceptedFileTypes();
        });
    });
}

// Update the selected conversion display
function updateSelectedConversionDisplay() {
    const meta = conversionMeta[selectedConversionType];
    selectedConversion.innerHTML = `
        <div class="selected-label">Selected Conversion:</div>
        <div class="selected-type">
            <span class="type-icon">${meta.icon}</span>
            <span class="type-text">${meta.text}</span>
        </div>
    `;
    
    // Update upload info text
    uploadInfo.textContent = `Max file size: 10MB • Accepted: ${meta.acceptText}`;
}

// Update accepted file types based on conversion
function updateAcceptedFileTypes() {
    const meta = conversionMeta[selectedConversionType];
    fileInput.setAttribute('accept', meta.accept.join(','));
}

// Upload Area Interactions
function initializeUploadArea() {
    // Click to upload
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });
    
    // Drag and drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0]);
        }
    });
    
    // File input change
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0]);
        }
    });
}

// Handle File Selection
function handleFileSelect(file) {
    const meta = conversionMeta[selectedConversionType];
    
    // Validate file size (10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
        showError('File too large! Maximum size is 10MB. Please choose a smaller file.');
        return;
    }
    
    // Validate file type
    const extension = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!meta.accept.includes(extension)) {
        showError(`Invalid file type! Please upload a ${meta.acceptText} for ${meta.text} conversion.`);
        return;
    }
    
    // File is valid - store it
    selectedFile = file;
    
    // Update UI to show selected file
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    
    // Hide upload area, show file selected
    uploadArea.style.display = 'none';
    fileSelected.style.display = 'block';
    convertBtnContainer.style.display = 'block';
    
    hideError();
}

// Remove selected file
function removeFile() {
    selectedFile = null;
    fileInput.value = '';
    
    uploadArea.style.display = 'block';
    fileSelected.style.display = 'none';
    convertBtnContainer.style.display = 'none';
    
    hideError();
}

// Perform Conversion
async function performConversion() {
    if (!selectedFile) {
        showError('Please select a file first.');
        return;
    }
    
    // Hide convert button, show loading
    convertBtnContainer.innerHTML = `
        <div style="text-align: center; padding: 20px;">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" class="spin" style="color: var(--primary); margin: 0 auto;">
                <circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="4" stroke-dasharray="20 120" opacity="0.3"/>
            </svg>
            <p style="margin-top: 16px; color: var(--text-muted); font-size: 16px;">Converting your file...</p>
        </div>
    `;
    
    // Add spinning animation
    const style = document.createElement('style');
    style.textContent = `
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    `;
    if (!document.getElementById('spin-style')) {
        style.id = 'spin-style';
        document.head.appendChild(style);
    }
    
    // Prepare form data
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('conversion_type', selectedConversionType);
    
    if (selectedConversionType === 'csv_to_sql') {
        const tableName = document.getElementById('tableName').value || 'data_table';
        formData.append('table_name', tableName);
    }
    
    try {
        const response = await fetch('/convert', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Conversion failed');
        }
        
        // Get the blob
        const blob = await response.blob();
        const filename = getOutputFilename(selectedFile.name);
        
        // Create download link
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        
        // Show success
        convertBtnContainer.style.display = 'none';
        resultDiv.innerHTML = `
            <div class="result-success">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                    <circle cx="24" cy="24" r="22" fill="#10b981" opacity="0.1"/>
                    <path d="M14 24L20 30L34 16" stroke="#10b981" stroke-width="3" stroke-linecap="round"/>
                </svg>
                <h3>Conversion Complete!</h3>
                <button class="download-btn" onclick="downloadFile('${url}', '${filename}')">
                    Download ${filename}
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <path d="M10 2V14M10 14L6 10M10 14L14 10M3 18H17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </button>
                <button class="secondary-btn" onclick="resetForNewConversion()" style="
                    margin-top: 12px;
                    padding: 12px 24px;
                    background: transparent;
                    border: 2px solid var(--border);
                    color: var(--text);
                    border-radius: 8px;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.3s;
                ">Convert Another File</button>
            </div>
        `;
        resultDiv.style.display = 'block';
        
        // Track conversion for ad optimization
        if (typeof gtag !== 'undefined') {
            gtag('event', 'conversion', {
                'conversion_type': selectedConversionType,
                'file_size': selectedFile.size
            });
        }
        
    } catch (error) {
        showError(error.message);
        
        // Reset convert button
        convertBtnContainer.innerHTML = `
            <button class="convert-btn" onclick="performConversion()" type="button">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M4 10H16M16 10L12 6M16 10L12 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                Convert File
            </button>
        `;
    }
}

// Download file function
function downloadFile(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
}

// Reset for new conversion
function resetForNewConversion() {
    resetUpload();
    resultDiv.style.display = 'none';
}

// Helper Functions
function getOutputFilename(originalName) {
    const baseName = originalName.split('.').slice(0, -1).join('.');
    const extensionMap = {
        'csv_to_json': '.json',
        'json_to_csv': '.csv',
        'excel_to_json': '.json',
        'xml_to_json': '.json',
        'csv_to_sql': '.sql'
    };
    
    return baseName + (extensionMap[selectedConversionType] || '.txt');
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function showError(message) {
    errorDiv.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="display: inline-block; vertical-align: middle; margin-right: 12px;">
            <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
            <path d="M12 8V12M12 16H12.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <span>${message}</span>
    `;
    errorDiv.style.display = 'block';
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        hideError();
    }, 5000);
}

function hideError() {
    errorDiv.style.display = 'none';
}

function resetUpload() {
    selectedFile = null;
    fileInput.value = '';
    
    uploadArea.style.display = 'block';
    fileSelected.style.display = 'none';
    convertBtnContainer.style.display = 'none';
    resultDiv.style.display = 'none';
    
    hideError();
}

// Analytics for AdSense Optimization
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('conversion-option')) {
        if (typeof gtag !== 'undefined') {
            gtag('event', 'select_conversion_type', {
                'conversion_type': e.target.dataset.type
            });
        }
    }
});