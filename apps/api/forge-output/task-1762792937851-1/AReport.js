const fs = require('fs').promises;
const path = require('path');

/**
 * Checks if a file has a JavaScript extension
 * @param {string} filename - The filename to check
 * @returns {boolean} True if the file is a JavaScript file
 */
const isJavaScriptFile = (filename) => {
  const jsExtensions = ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx'];
  const extension = path.extname(filename).toLowerCase();
  return jsExtensions.includes(extension);
};

/**
 * Checks if a directory should be excluded from scanning
 * @param {string} dirName - The directory name to check
 * @returns {boolean} True if the directory should be excluded
 */
const shouldExcludeDirectory = (dirName) => {
  const excludedDirs = ['node_modules', '.git', 'dist', 'build', 'coverage', '.next', '.nuxt'];
  return excludedDirs.includes(dirName);
};

/**
 * Gets file statistics for a given file path
 * @param {string} filePath - The path to the file
 * @returns {Promise<Object>} Object containing file statistics
 */
const getFileStats = async (filePath) => {
  try {
    const stats = await fs.stat(filePath);
    const content = await fs.readFile(filePath, 'utf8');
    
    // Count lines of code (excluding empty lines and comments)
    const lines = content.split('\n');
    const totalLines = lines.length;
    const emptyLines = lines.filter(line => line.trim() === '').length;
    const commentLines = lines.filter(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*');
    }).length;
    const codeLines = totalLines - emptyLines - commentLines;

    return {
      path: filePath,
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime,
      totalLines,
      codeLines,
      emptyLines,
      commentLines
    };
  } catch (error) {
    console.warn(`Warning: Could not read file ${filePath}: ${error.message}`);
    return null;
  }
};

/**
 * Recursively scans a directory for JavaScript files
 * @param {string} dirPath - The directory path to scan
 * @returns {Promise<Array<string>>} Array of JavaScript file paths
 */
const scanDirectory = async (dirPath) => {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    
    const filePromises = entries
      .filter(entry => !entry.isDirectory() && isJavaScriptFile(entry.name))
      .map(entry => path.join(dirPath, entry.name));
    
    const directoryPromises = entries
      .filter(entry => entry.isDirectory() && !shouldExcludeDirectory(entry.name))
      .map(async (entry) => {
        const subDirPath = path.join(dirPath, entry.name);
        return await scanDirectory(subDirPath);
      });
    
    const directoryResults = await Promise.all(directoryPromises);
    const flattenedDirectoryResults = directoryResults.flat();
    
    return [...filePromises, ...flattenedDirectoryResults];
  } catch (error) {
    console.warn(`Warning: Could not scan directory ${dirPath}: ${error.message}`);
    return [];
  }
};

/**
 * Generates a summary of the JavaScript files analysis
 * @param {Array<Object>} fileStats - Array of file statistics objects
 * @returns {Object} Summary statistics
 */
const generateSummary = (fileStats) => {
  const validStats = fileStats.filter(stat => stat !== null);
  
  if (validStats.length === 0) {
    return {
      totalFiles: 0,
      totalSize: 0,
      totalLines: 0,
      totalCodeLines: 0,
      averageFileSize: 0,
      averageLinesPerFile: 0,
      largestFile: null,
      mostRecentlyModified: null
    };
  }

  const totalFiles = validStats.length;
  const totalSize = validStats.reduce((sum, stat) => sum + stat.size, 0);
  const totalLines = validStats.reduce((sum, stat) => sum + stat.totalLines, 0);
  const totalCodeLines = validStats.reduce((sum, stat) => sum + stat.codeLines, 0);
  
  const largestFile = validStats.reduce((largest, current) => 
    current.size > largest.size ? current : largest
  );
  
  const mostRecentlyModified = validStats.reduce((mostRecent, current) => 
    current.modified > mostRecent.modified ? current : mostRecent
  );

  return {
    totalFiles,
    totalSize,
    totalLines,
    totalCodeLines,
    averageFileSize: Math.round(totalSize / totalFiles),
    averageLinesPerFile: Math.round(totalLines / totalFiles),
    largestFile: {
      path: largestFile.path,
      size: largestFile.size
    },
    mostRecentlyModified: {
      path: mostRecentlyModified.path,
      modified: mostRecentlyModified.modified
    }
  };
};

/**
 * Formats file size in human-readable format
 * @param {number} bytes - Size in bytes
 * @returns {string} Formatted size string
 */
const formatFileSize = (bytes) => {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  
  return `${size.toFixed(2)} ${units[unitIndex]}`;
};

/**
 * Creates a detailed report of JavaScript files in the specified directory
 * @param {string} rootPath - The root directory to scan (defaults to current directory)
 * @returns {Promise<Object>} Complete report object
 */
const createJavaScriptFilesReport = async (rootPath = process.cwd()) => {
  try {
    console.log(`Scanning for JavaScript files in: ${rootPath}`);
    
    // Find all JavaScript files
    const jsFiles = await scanDirectory(rootPath);
    console.log(`Found ${jsFiles.length} JavaScript files`);
    
    // Get detailed statistics for each file
    const fileStatsPromises = jsFiles.map(filePath => getFileStats(filePath));
    const fileStats = await Promise.all(fileStatsPromises);
    
    // Generate summary
    const summary = generateSummary(fileStats);
    
    // Format the report
    const report = {
      metadata: {
        scanPath: rootPath,
        scanDate: new Date().toISOString(),
        scanDuration: Date.now()
      },
      summary: {
        ...summary,
        totalSizeFormatted: formatFileSize(summary.totalSize),
        averageFileSizeFormatted: formatFileSize(summary.averageFileSize)
      },
      files: fileStats
        .filter(stat => stat !== null)
        .map(stat => ({
          ...stat,
          sizeFormatted: formatFileSize(stat.size),
          relativePath: path.relative(rootPath, stat.path)
        }))
        .sort((a, b) => b.size - a.size) // Sort by size descending
    };
    
    return report;
  } catch (error) {
    throw new Error(`Failed to create JavaScript files report: ${error.message}`);
  }
};

/**
 * Saves the report to a JSON file
 * @param {Object} report - The report object to save
 * @param {string} outputPath - The output file path
 * @returns {Promise<void>}
 */
const saveReportToFile = async (report, outputPath = 'javascript-files-report.json') => {
  try {
    const reportJson = JSON.stringify(report, null, 2);
    await fs.writeFile(outputPath, reportJson, 'utf8');
    console.log(`Report saved to: ${outputPath}`);
  } catch (error) {
    throw new Error(`Failed to save report: ${error.message}`);
  }
};

/**
 * Prints a formatted summary to the console
 * @param {Object} report - The report object
 * @returns {void}
 */
const printReportSummary = (report) => {
  const { summary, metadata } = report;
  
  console.log('\n=== JavaScript Files Report ===');
  console.log(`Scan Path: ${metadata.scanPath}`);
  console.log(`Scan Date: ${metadata.scanDate}`);
  console.log(`Total Files: ${summary.totalFiles}`);
  console.log(`Total Size: ${summary.totalSizeFormatted}`);
  console.log(`Total Lines: ${summary.totalLines.toLocaleString()}`);
  console.log(`Total Code Lines: ${summary.totalCodeLines.toLocaleString()}`);
  console.log(`Average File Size: ${summary.averageFileSizeFormatted}`);
  console.log(`Average Lines per File: ${summary.averageLinesPerFile}`);
  
  if (summary.largestFile) {
    console.log(`Largest File: ${summary.largestFile.path} (${formatFileSize(summary.largestFile.size)})`);
  }
  
  if (summary.mostRecentlyModified) {
    console.log(`Most Recently Modified: ${summary.mostRecentlyModified.path} (${summary.mostRecentlyModified.modified})`);
  }
  
  console.log('================================\n');
};

module.exports = {
  createJavaScriptFilesReport,
  saveReportToFile,
  printReportSummary,
  isJavaScriptFile,
  shouldExcludeDirectory,
  getFileStats,
  scanDirectory,
  generateSummary,
  formatFileSize
};

// CLI usage when run directly
if (require.main === module) {
  const main = async () => {
    try {
      const targetPath = process.argv[2] || process.cwd();
      const outputFile = process.argv[3] || 'javascript-files-report.json';
      
      const report = await createJavaScriptFilesReport(targetPath);
      printReportSummary(report);
      await saveReportToFile(report, outputFile);
    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  };
  
  main();
}