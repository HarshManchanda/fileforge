// Global state
let selectedConversionType = 'csv_to_json';
let selectedFile = null;

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const resultDiv = document.getElementById('result');
const errorDiv = document.getElementById('error');
const tableNameInput = document.getElementById('tableNameInput');
const conversionOptions = document.querySelectorAll('.conversion-option');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeConversionOptions();
    initializeUploadArea();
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

// Update accepted file types based on conversion
function updateAcceptedFileTypes() {
    const acceptMap = {
        'csv_to_json': '.csv',
        'json_to_csv': '.json',
        'excel_to_json': '.xlsx,.xls',
        'xml_to_json': '.xml',
        'csv_to_sql': '.csv'
    };
    
    fileInput.setAttribute('accept', acceptMap[selectedConversionType] || '*');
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
    // Validate file size (10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
        showError('File too large! Maximum size is 10MB.');
        return;
    }
    
    // Validate file type
    const extension = '.' + file.name.split('.').pop().toLowerCase();
    const acceptedTypes = fileInput.getAttribute('accept').split(',');
    
    if (!acceptedTypes.includes(extension)) {
        showError(`Invalid file type. Please upload a ${acceptedTypes.join(', ')} file.`);
        return;
    }
    
    selectedFile = file;
    
    // Update upload area to show file name
    uploadArea.innerHTML = `
        <div class="upload-icon">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <path d="M32 8L32 40M32 40L20 28M32 40L44 28" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
                <rect x="12" y="48" width="40" height="8" rx="2" fill="currentColor" opacity="0.3"/>
            </svg>
        </div>
        <div class="upload-text">
            <h3>${file.name}</h3>
            <p>${formatFileSize(file.size)}</p>
        </div>
        <button class="convert-btn" onclick="performConversion()" style="
            margin-top: 24px;
            padding: 14px 32px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border: none;
            border-radius: 12px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: transform 0.3s;
        " onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
            Convert File
        </button>
    `;
    
    hideError();
}

// Perform Conversion
async function performConversion() {
    if (!selectedFile) {
        showError('Please select a file first.');
        return;
    }
    
    // Show loading state
    uploadArea.innerHTML = `
        <div class="upload-icon">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" class="spin">
                <circle cx="32" cy="32" r="28" stroke="currentColor" stroke-width="4" stroke-dasharray="20 160" opacity="0.3"/>
            </svg>
        </div>
        <div class="upload-text">
            <h3>Converting...</h3>
            <p>Please wait</p>
        </div>
    `;
    
    // Add spinning animation
    const style = document.createElement('style');
    style.textContent = `
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    `;
    document.head.appendChild(style);
    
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
        
        // Show success and download button
        resultDiv.style.display = 'block';
        uploadArea.style.display = 'none';
        
        document.getElementById('downloadBtn').onclick = () => {
            a.click();
            window.URL.revokeObjectURL(url);
        };
        
        // Track conversion for ad optimization
        if (typeof gtag !== 'undefined') {
            gtag('event', 'conversion', {
                'conversion_type': selectedConversionType,
                'file_size': selectedFile.size
            });
        }
        
    } catch (error) {
        showError(error.message);
        resetUpload();
    }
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
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    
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
    resultDiv.style.display = 'none';
    uploadArea.style.display = 'block';
    
    uploadArea.innerHTML = `
        <div class="upload-icon">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="30" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4"/>
                <path d="M32 20V44M20 32H44" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
            </svg>
        </div>
        <div class="upload-text">
            <h3>Drop your file here</h3>
            <p>or click to browse</p>
        </div>
        <div class="upload-info">
            Max file size: 10MB • Formats: CSV, JSON, Excel, XML
        </div>
    `;
    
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