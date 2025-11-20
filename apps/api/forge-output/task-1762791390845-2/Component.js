/**
 * Project Navigator - A functional utility for navigating project directories
 * @fileoverview Provides utilities to explore and navigate project structure
 */

const fs = require('fs').promises;
const path = require('path');

/**
 * @typedef {Object} FileInfo
 * @property {string} name - File or directory name
 * @property {string} path - Full path to the file/directory
 * @property {boolean} isDirectory - Whether the item is a directory
 * @property {number} size - File size in bytes (0 for directories)
 * @property {Date} modified - Last modified date
 */

/**
 * @typedef {Object} NavigationResult
 * @property {string} currentPath - Current directory path
 * @property {FileInfo[]} contents - Directory contents
 * @property {number} totalItems - Total number of items
 * @property {number} directories - Number of directories
 * @property {number} files - Number of files
 */

/**
 * Base project path
 * @type {string}
 */
const PROJECT_ROOT = '/Users/garyoleary/T-Code US-A/BMAD-METHOD';

/**
 * Checks if a given path exists and is accessible
 * @param {string} targetPath - Path to check
 * @returns {Promise<boolean>} True if path exists and is accessible
 */
const pathExists = async (targetPath) => {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
};

/**
 * Gets file/directory statistics
 * @param {string} itemPath - Path to the item
 * @returns {Promise<FileInfo>} File information object
 */
const getFileInfo = async (itemPath) => {
  try {
    const stats = await fs.stat(itemPath);
    const name = path.basename(itemPath);
    
    return {
      name,
      path: itemPath,
      isDirectory: stats.isDirectory(),
      size: stats.size,
      modified: stats.mtime
    };
  } catch (error) {
    throw new Error(`Failed to get info for ${itemPath}: ${error.message}`);
  }
};

/**
 * Reads directory contents and returns file information
 * @param {string} dirPath - Directory path to read
 * @returns {Promise<FileInfo[]>} Array of file information objects
 */
const readDirectoryContents = async (dirPath) => {
  try {
    const items = await fs.readdir(dirPath);
    const fileInfoPromises = items.map(item => 
      getFileInfo(path.join(dirPath, item))
    );
    
    return await Promise.all(fileInfoPromises);
  } catch (error) {
    throw new Error(`Failed to read directory ${dirPath}: ${error.message}`);
  }
};

/**
 * Filters file information based on type
 * @param {FileInfo[]} items - Array of file information
 * @param {'files' | 'directories' | 'all'} type - Filter type
 * @returns {FileInfo[]} Filtered array
 */
const filterByType = (items, type = 'all') => {
  switch (type) {
    case 'files':
      return items.filter(item => !item.isDirectory);
    case 'directories':
      return items.filter(item => item.isDirectory);
    case 'all':
    default:
      return items;
  }
};

/**
 * Sorts file information by specified criteria
 * @param {FileInfo[]} items - Array of file information
 * @param {'name' | 'size' | 'modified' | 'type'} sortBy - Sort criteria
 * @param {boolean} ascending - Sort order
 * @returns {FileInfo[]} Sorted array
 */
const sortItems = (items, sortBy = 'name', ascending = true) => {
  const sorted = [...items].sort((a, b) => {
    let comparison = 0;
    
    switch (sortBy) {
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'size':
        comparison = a.size - b.size;
        break;
      case 'modified':
        comparison = a.modified.getTime() - b.modified.getTime();
        break;
      case 'type':
        // Directories first, then files
        if (a.isDirectory && !b.isDirectory) comparison = -1;
        else if (!a.isDirectory && b.isDirectory) comparison = 1;
        else comparison = a.name.localeCompare(b.name);
        break;
      default:
        comparison = a.name.localeCompare(b.name);
    }
    
    return ascending ? comparison : -comparison;
  });
  
  return sorted;
};

/**
 * Resolves relative path from project root
 * @param {string} relativePath - Relative path from project root
 * @returns {string} Absolute path
 */
const resolveProjectPath = (relativePath = '') => {
  return path.resolve(PROJECT_ROOT, relativePath);
};

/**
 * Validates if path is within project boundaries
 * @param {string} targetPath - Path to validate
 * @returns {boolean} True if path is within project
 */
const isWithinProject = (targetPath) => {
  const resolvedPath = path.resolve(targetPath);
  const resolvedRoot = path.resolve(PROJECT_ROOT);
  return resolvedPath.startsWith(resolvedRoot);
};

/**
 * Navigates to a specific directory and returns its contents
 * @param {string} relativePath - Relative path from project root
 * @param {Object} options - Navigation options
 * @param {'files' | 'directories' | 'all'} options.filter - Filter type
 * @param {'name' | 'size' | 'modified' | 'type'} options.sortBy - Sort criteria
 * @param {boolean} options.ascending - Sort order
 * @returns {Promise<NavigationResult>} Navigation result with directory contents
 */
const navigateToPath = async (relativePath = '', options = {}) => {
  const {
    filter = 'all',
    sortBy = 'type',
    ascending = true
  } = options;
  
  const targetPath = resolveProjectPath(relativePath);
  
  // Validate path is within project boundaries
  if (!isWithinProject(targetPath)) {
    throw new Error('Path is outside project boundaries');
  }
  
  // Check if path exists
  if (!(await pathExists(targetPath))) {
    throw new Error(`Path does not exist: ${targetPath}`);
  }
  
  // Get directory contents
  const contents = await readDirectoryContents(targetPath);
  
  // Apply filtering and sorting
  const filteredContents = filterByType(contents, filter);
  const sortedContents = sortItems(filteredContents, sortBy, ascending);
  
  // Calculate statistics
  const directories = contents.filter(item => item.isDirectory).length;
  const files = contents.filter(item => !item.isDirectory).length;
  
  return {
    currentPath: targetPath,
    contents: sortedContents,
    totalItems: contents.length,
    directories,
    files
  };
};

/**
 * Gets the parent directory path
 * @param {string} currentPath - Current directory path
 * @returns {string} Parent directory path
 */
const getParentPath = (currentPath) => {
  const resolvedCurrent = path.resolve(currentPath);
  const resolvedRoot = path.resolve(PROJECT_ROOT);
  
  if (resolvedCurrent === resolvedRoot) {
    return resolvedRoot; // Already at root
  }
  
  return path.dirname(resolvedCurrent);
};

/**
 * Searches for files/directories matching a pattern
 * @param {string} searchPath - Path to search in
 * @param {string} pattern - Search pattern (supports wildcards)
 * @param {Object} options - Search options
 * @param {boolean} options.recursive - Whether to search recursively
 * @param {boolean} options.caseSensitive - Whether search is case sensitive
 * @returns {Promise<FileInfo[]>} Array of matching items
 */
const searchInPath = async (searchPath = '', pattern = '*', options = {}) => {
  const {
    recursive = false,
    caseSensitive = false
  } = options;
  
  const targetPath = resolveProjectPath(searchPath);
  
  if (!isWithinProject(targetPath) || !(await pathExists(targetPath))) {
    return [];
  }
  
  const contents = await readDirectoryContents(targetPath);
  const regex = new RegExp(
    pattern.replace(/\*/g, '.*').replace(/\?/g, '.'),
    caseSensitive ? 'g' : 'gi'
  );
  
  let matches = contents.filter(item => regex.test(item.name));
  
  // Recursive search in subdirectories
  if (recursive) {
    const subdirectories = contents.filter(item => item.isDirectory);
    const recursivePromises = subdirectories.map(async (dir) => {
      const relativePath = path.relative(PROJECT_ROOT, dir.path);
      return searchInPath(relativePath, pattern, options);
    });
    
    const recursiveResults = await Promise.all(recursivePromises);
    matches = matches.concat(...recursiveResults);
  }
  
  return matches;
};

/**
 * Gets project summary statistics
 * @returns {Promise<Object>} Project statistics
 */
const getProjectSummary = async () => {
  const rootContents = await navigateToPath();
  
  return {
    projectRoot: PROJECT_ROOT,
    totalItems: rootContents.totalItems,
    directories: rootContents.directories,
    files: rootContents.files,
    lastScanned: new Date().toISOString()
  };
};

module.exports = {
  navigateToPath,
  searchInPath,
  getProjectSummary,
  getParentPath,
  resolveProjectPath,
  isWithinProject,
  pathExists,
  PROJECT_ROOT
};