package com.projectanalysis.navigator;

import java.io.IOException;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Navigator utility for finding and analyzing JavaScript files in a project.
 * Provides comprehensive reporting capabilities with functional programming approach.
 */
public final class JavaScriptFileNavigator {
    
    private static final String JS_FILE_EXTENSION = ".js";
    private static final String JSX_FILE_EXTENSION = ".jsx";
    private static final String TS_FILE_EXTENSION = ".ts";
    private static final String TSX_FILE_EXTENSION = ".tsx";
    
    private static final Set<String> JAVASCRIPT_EXTENSIONS = Set.of(
        JS_FILE_EXTENSION, JSX_FILE_EXTENSION, TS_FILE_EXTENSION, TSX_FILE_EXTENSION
    );
    
    // Common directories to exclude from analysis
    private static final Set<String> EXCLUDED_DIRECTORIES = Set.of(
        "node_modules", ".git", "dist", "build", "target", ".idea", 
        "coverage", ".nyc_output", "tmp", "temp"
    );
    
    private final Path rootPath;
    private final Set<String> customExcludedDirs;
    
    /**
     * Creates a navigator for the specified root directory.
     * 
     * @param rootPath The root directory to analyze
     * @param customExcludedDirs Additional directories to exclude from analysis
     */
    public JavaScriptFileNavigator(Path rootPath, Set<String> customExcludedDirs) {
        this.rootPath = Objects.requireNonNull(rootPath, "Root path cannot be null");
        this.customExcludedDirs = Optional.ofNullable(customExcludedDirs)
            .orElse(Collections.emptySet());
        
        if (!Files.exists(rootPath)) {
            throw new IllegalArgumentException("Root path does not exist: " + rootPath);
        }
    }
    
    /**
     * Creates a navigator with default excluded directories.
     * 
     * @param rootPath The root directory to analyze
     */
    public JavaScriptFileNavigator(Path rootPath) {
        this(rootPath, null);
    }
    
    /**
     * Generates a comprehensive summary report of all JavaScript files in the project.
     * 
     * @return JavaScript file summary report
     * @throws IOException if file system access fails
     */
    public JavaScriptSummaryReport generateSummaryReport() throws IOException {
        List<JavaScriptFileInfo> jsFiles = findAllJavaScriptFiles();
        
        return JavaScriptSummaryReport.builder()
            .reportGeneratedAt(LocalDateTime.now())
            .rootDirectory(rootPath.toString())
            .totalFiles(jsFiles.size())
            .filesByExtension(groupFilesByExtension(jsFiles))
            .totalSizeInBytes(calculateTotalSize(jsFiles))
            .largestFiles(findLargestFiles(jsFiles, 10))
            .directoryStatistics(generateDirectoryStatistics(jsFiles))
            .fileDetails(jsFiles)
            .build();
    }
    
    /**
     * Finds all JavaScript-related files in the project directory tree.
     * 
     * @return List of JavaScript file information objects
     * @throws IOException if file system traversal fails
     */
    public List<JavaScriptFileInfo> findAllJavaScriptFiles() throws IOException {
        try (Stream<Path> pathStream = Files.walk(rootPath)) {
            return pathStream
                .filter(this::isRegularFile)
                .filter(this::isJavaScriptFile)
                .filter(this::isNotInExcludedDirectory)
                .map(this::createFileInfo)
                .filter(Optional::isPresent)
                .map(Optional::get)
                .sorted(Comparator.comparing(JavaScriptFileInfo::getRelativePath))
                .collect(Collectors.toList());
        }
    }
    
    /**
     * Predicate to check if path is a regular file.
     */
    private boolean isRegularFile(Path path) {
        return Files.isRegularFile(path);
    }
    
    /**
     * Predicate to check if file has JavaScript-related extension.
     */
    private boolean isJavaScriptFile(Path path) {
        String fileName = path.getFileName().toString().toLowerCase();
        return JAVASCRIPT_EXTENSIONS.stream()
            .anyMatch(fileName::endsWith);
    }
    
    /**
     * Predicate to check if file is not in excluded directory.
     */
    private boolean isNotInExcludedDirectory(Path path) {
        Set<String> allExcludedDirs = Stream.concat(
            EXCLUDED_DIRECTORIES.stream(),
            customExcludedDirs.stream()
        ).collect(Collectors.toSet());
        
        return path.getParent() == null || 
            allExcludedDirs.stream().noneMatch(excluded -> 
                path.toString().contains(FileSystems.getDefault().getSeparator() + excluded + FileSystems.getDefault().getSeparator()) ||
                path.toString().endsWith(FileSystems.getDefault().getSeparator() + excluded)
            );
    }
    
    /**
     * Creates file information object from path.
     */
    private Optional<JavaScriptFileInfo> createFileInfo(Path path) {
        try {
            BasicFileAttributes attrs = Files.readAttributes(path, BasicFileAttributes.class);
            return Optional.of(JavaScriptFileInfo.builder()
                .absolutePath(path.toString())
                .relativePath(rootPath.relativize(path).toString())
                .fileName(path.getFileName().toString())
                .extension(getFileExtension(path))
                .sizeInBytes(attrs.size())
                .lastModified(attrs.lastModifiedTime().toInstant())
                .directory(path.getParent().toString())
                .relativeDirectory(rootPath.relativize(path.getParent()).toString())
                .build());
        } catch (IOException e) {
            // Log error and skip file rather than failing entire operation
            System.err.println("Warning: Could not read attributes for file: " + path + " - " + e.getMessage());
            return Optional.empty();
        }
    }
    
    /**
     * Extracts file extension from path.
     */
    private String getFileExtension(Path path) {
        String fileName = path.getFileName().toString();
        int lastDotIndex = fileName.lastIndexOf('.');
        return lastDotIndex > 0 ? fileName.substring(lastDotIndex) : "";
    }
    
    /**
     * Groups files by their extensions.
     */
    private Map<String, Long> groupFilesByExtension(List<JavaScriptFileInfo> files) {
        return files.stream()
            .collect(Collectors.groupingBy(
                JavaScriptFileInfo::getExtension,
                Collectors.counting()
            ));
    }
    
    /**
     * Calculates total size of all files.
     */
    private long calculateTotalSize(List<JavaScriptFileInfo> files) {
        return files.stream()
            .mapToLong(JavaScriptFileInfo::getSizeInBytes)
            .sum();
    }
    
    /**
     * Finds the largest files by size.
     */
    private List<JavaScriptFileInfo> findLargestFiles(List<JavaScriptFileInfo> files, int limit) {
        return files.stream()
            .sorted(Comparator.comparing(JavaScriptFileInfo::getSizeInBytes).reversed())
            .limit(limit)
            .collect(Collectors.toList());
    }
    
    /**
     * Generates directory-level statistics.
     */
    private Map<String, DirectoryStats> generateDirectoryStatistics(List<JavaScriptFileInfo> files) {
        return files.stream()
            .collect(Collectors.groupingBy(
                JavaScriptFileInfo::getRelativeDirectory,
                Collectors.collectingAndThen(
                    Collectors.toList(),
                    fileList -> DirectoryStats.builder()
                        .fileCount(fileList.size())
                        .totalSizeInBytes(fileList.stream().mapToLong(JavaScriptFileInfo::getSizeInBytes).sum())
                        .extensionBreakdown(fileList.stream()
                            .collect(Collectors.groupingBy(
                                JavaScriptFileInfo::getExtension,
                                Collectors.counting()
                            )))
                        .build()
                )
            ));
    }
}

/**
 * Immutable data class representing JavaScript file information.
 */
final class JavaScriptFileInfo {
    private final String absolutePath;
    private final String relativePath;
    private final String fileName;
    private final String extension;
    private final long sizeInBytes;
    private final java.time.Instant lastModified;
    private final String directory;
    private final String relativeDirectory;
    
    private JavaScriptFileInfo(Builder builder) {
        this.absolutePath = builder.absolutePath;
        this.relativePath = builder.relativePath;
        this.fileName = builder.fileName;
        this.extension = builder.extension;
        this.sizeInBytes = builder.sizeInBytes;
        this.lastModified = builder.lastModified;
        this.directory = builder.directory;
        this.relativeDirectory = builder.relativeDirectory;
    }
    
    public static Builder builder() {
        return new Builder();
    }
    
    // Getters
    public String getAbsolutePath() { return absolutePath; }
    public String getRelativePath() { return relativePath; }
    public String getFileName() { return fileName; }
    public String getExtension() { return extension; }
    public long getSizeInBytes() { return sizeInBytes; }
    public java.time.Instant getLastModified() { return lastModified; }
    public String getDirectory() { return directory; }
    public String getRelativeDirectory() { return relativeDirectory; }
    
    public static final class Builder {
        private String absolutePath;
        private String relativePath;
        private String fileName;
        private String extension;
        private long sizeInBytes;
        private java.time.Instant lastModified;
        private String directory;
        private String relativeDirectory;
        
        public Builder absolutePath(String absolutePath) {
            this.absolutePath = absolutePath;
            return this;
        }
        
        public Builder relativePath(String relativePath) {
            this.relativePath = relativePath;
            return this;
        }
        
        public Builder fileName(String fileName) {
            this.fileName = fileName;
            return this;
        }
        
        public Builder extension(String extension) {
            this.extension = extension;
            return this;
        }
        
        public Builder sizeInBytes(long sizeInBytes) {
            this.sizeInBytes = sizeInBytes;
            return this;
        }
        
        public Builder lastModified(java.time.Instant lastModified) {
            this.lastModified = lastModified;
            return this;
        }
        
        public Builder directory(String directory) {
            this.directory = directory;
            return this;
        }
        
        public Builder relativeDirectory(String relativeDirectory) {
            this.relativeDirectory = relativeDirectory;
            return this;
        }
        
        public JavaScriptFileInfo build() {
            return new JavaScriptFileInfo(this);
        }
    }
}

/**
 * Immutable data class representing directory statistics.
 */
final class DirectoryStats {
    private final int fileCount;
    private final long totalSizeInBytes;
    private final Map<String, Long> extensionBreakdown;
    
    private DirectoryStats(Builder builder) {
        this.fileCount = builder.fileCount;
        this.totalSizeInBytes = builder.totalSizeInBytes;
        this.extensionBreakdown = Collections.unmodifiableMap(builder.extensionBreakdown);
    }
    
    public static Builder builder() {
        return new Builder();
    }
    
    // Getters
    public int getFileCount() { return fileCount; }
    public long getTotalSizeInBytes() { return totalSizeInBytes; }
    public Map<String, Long> getExtensionBreakdown() { return extensionBreakdown; }
    
    public static final class Builder {
        private int fileCount;
        private long totalSizeInBytes;
        private Map<String, Long> extensionBreakdown = new HashMap<>();
        
        public Builder fileCount(int fileCount) {
            this.fileCount = fileCount;
            return this;
        }
        
        public Builder totalSizeInBytes(long totalSizeInBytes) {
            this.totalSizeInBytes = totalSizeInBytes;
            return this;
        }
        
        public Builder extensionBreakdown(Map<String, Long> extensionBreakdown) {
            this.extensionBreakdown = new HashMap<>(extensionBreakdown);
            return this;
        }
        
        public DirectoryStats build() {
            return new DirectoryStats(this);
        }
    }
}

/**
 * Comprehensive summary report of JavaScript files in the project.
 */
final class JavaScriptSummaryReport {
    private final LocalDateTime reportGeneratedAt;
    private final String rootDirectory;
    private final int totalFiles;
    private final Map<String, Long> filesByExtension;
    private final long totalSizeInBytes;
    private final List<JavaScriptFileInfo> largestFiles;
    private final Map<String, DirectoryStats> directoryStatistics;
    private final List<JavaScriptFileInfo> fileDetails;
    
    private JavaScriptSummaryReport(Builder builder) {
        this.reportGeneratedAt = builder.reportGeneratedAt;
        this.rootDirectory = builder.rootDirectory;
        this.totalFiles = builder.totalFiles;
        this.filesByExtension = Collections.unmodifiableMap(builder.filesByExtension);
        this.totalSizeInBytes = builder.totalSizeInBytes;
        this.largestFiles = Collections.unmodifiableList(builder.largestFiles);
        this.directoryStatistics = Collections.unmodifiableMap(builder.directoryStatistics);
        this.fileDetails = Collections.unmodifiableList(builder.fileDetails);
    }
    
    public static Builder builder() {
        return new Builder();
    }
    
    /**
     * Formats the report as a human-readable string.
     */
    public String formatReport() {
        StringBuilder sb = new StringBuilder();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
        
        sb.append("=== JavaScript File Analysis Report ===\n");
        sb.append("Generated: ").append(reportGeneratedAt.format(formatter)).append("\n");
        sb.append("Root Directory: ").append(rootDirectory).append("\n\n");
        
        sb.append("=== Summary ===\n");
        sb.append("Total Files: ").append(totalFiles).append("\n");
        sb.append("Total Size: ").append(formatBytes(totalSizeInBytes)).append("\n\n");
        
        sb.append("=== Files by Extension ===\n");
        filesByExtension.entrySet().stream()
            .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
            .forEach(entry -> sb.append(String.format("%-6s: %d files\n", entry.getKey(), entry.getValue())));
        
        sb.append("\n=== Largest Files ===\n");
        largestFiles.stream()
            .limit(5)
            .forEach(file -> sb.append(String.format("%-50s %s\n", 
                file.getRelativePath(), formatBytes(file.getSizeInBytes()))));
        
        sb.append("\n=== Directory Summary ===\n");
        directoryStatistics.entrySet().stream()
            .sorted((e1, e2) -> Integer.compare(e2.getValue().getFileCount(), e1.getValue().getFileCount()))
            .limit(10)
            .forEach(entry -> sb.append(String.format("%-40s %d files, %s\n",
                entry.getKey(), 
                entry.getValue().getFileCount(),
                formatBytes(entry.getValue().getTotalSizeInBytes()))));
        
        return sb.toString();
    }
    
    private String formatBytes(long bytes) {
        String[] units = {"B", "KB", "MB", "GB"};
        double size = bytes;
        int unitIndex = 0;
        
        while (size >= 1024 && unitIndex < units.length - 1) {
            size /= 1024;
            unitIndex++;
        }
        
        return String.format("%.1f %s", size, units[unitIndex]);
    }
    
    // Getters
    public LocalDateTime getReportGeneratedAt() { return reportGeneratedAt; }
    public String getRootDirectory() { return rootDirectory; }
    public int getTotalFiles() { return totalFiles; }
    public Map<String, Long> getFilesByExtension() { return filesByExtension; }
    public long getTotalSizeInBytes() { return totalSizeInBytes; }
    public List<JavaScriptFileInfo> getLargestFiles() { return largestFiles; }
    public Map<String, DirectoryStats> getDirectoryStatistics() { return directoryStatistics; }
    public List<JavaScriptFileInfo> getFileDetails() { return fileDetails; }
    
    public static final class Builder {
        private LocalDateTime reportGeneratedAt;
        private String rootDirectory;
        private int totalFiles;
        private Map<String, Long> filesByExtension = new HashMap<>();
        private long totalSizeInBytes;
        private List<JavaScriptFileInfo> largestFiles = new ArrayList<>();
        private Map<String, DirectoryStats> directoryStatistics = new HashMap<>();
        private List<JavaScriptFileInfo> fileDetails = new ArrayList<>();
        
        public Builder reportGeneratedAt(LocalDateTime reportGeneratedAt) {
            this.reportGeneratedAt = reportGeneratedAt;
            return this;
        }
        
        public Builder rootDirectory(String rootDirectory) {
            this.rootDirectory = rootDirectory;
            return this;
        }
        
        public Builder totalFiles(int totalFiles) {
            this.totalFiles = totalFiles;
            return this;
        }
        
        public Builder filesByExtension(Map<String, Long> filesByExtension) {
            this.filesByExtension = new HashMap<>(filesByExtension);
            return this;
        }
        
        public Builder totalSizeInBytes(long totalSizeInBytes) {
            this.totalSizeInBytes = totalSizeInBytes;
            return this;
        }
        
        public Builder largestFiles(List<JavaScriptFileInfo> largestFiles) {
            this.largestFiles = new ArrayList<>(largestFiles);
            return this;
        }
        
        public Builder directoryStatistics(Map<String, DirectoryStats> directoryStatistics) {
            this.directoryStatistics = new HashMap<>(directoryStatistics);
            return this;
        }
        
        public Builder fileDetails(List<JavaScriptFileInfo> fileDetails) {
            this.fileDetails = new ArrayList<>(fileDetails);
            return this;
        }
        
        public JavaScriptSummaryReport build() {
            return new JavaScriptSummaryReport(this);
        }
    }
}