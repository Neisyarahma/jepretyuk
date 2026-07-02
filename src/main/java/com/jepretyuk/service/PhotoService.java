package com.jepretyuk.service;

import com.jepretyuk.model.Frame;
import com.jepretyuk.model.PhotoHistory;
import com.jepretyuk.model.User;
import com.jepretyuk.repository.FrameRepository;
import com.jepretyuk.repository.PhotoHistoryRepository;
import com.jepretyuk.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

@Service
public class PhotoService {

    @Autowired
    private PhotoHistoryRepository photoHistoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FrameRepository frameRepository;

    @Value("${jepretyuk.upload.dir}")
    private String uploadDir; // Contoh di properties: uploads/photos

    public PhotoHistory savePhoto(String googleId, Long frameId,
                                  String filterUsed, MultipartFile file) throws IOException {

        // 0. Validasi keamanan tipe file (hanya boleh file gambar)
        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            throw new IllegalArgumentException("File yang diunggah harus berupa gambar!");
        }

        // 1. Cari user berdasarkan googleId
        User user = userRepository.findByGoogleId(googleId)
                .orElseThrow(() -> new RuntimeException("User tidak ditemukan"));

        // 2. Cari frame berdasarkan ID
        Frame frame = frameRepository.findById(frameId)
                .orElseThrow(() -> new RuntimeException("Frame tidak ditemukan"));

        // 3. Buat nama file unik (UUID)
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss"));
        String uniqueID  = UUID.randomUUID().toString().substring(0, 8);
        String fileName  = "jepret_" + timestamp + "_" + uniqueID + ".png";

        // 4. Pastikan folder tujuan ada
        // Kita simpan di folder eksternal root project agar aman saat deploy
        Path rootLocation = Paths.get(uploadDir);
        if (!Files.exists(rootLocation)) {
            Files.createDirectories(rootLocation);
        }

        // 5. Simpan file fisik ke folder
        Path filePath = rootLocation.resolve(fileName);
        Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

        // 6. Simpan record ke database (Pemisahan Path dan Name)
        PhotoHistory history = new PhotoHistory();
        history.setUser(user);
        history.setFrame(frame);
        
        // Simpan path relatifnya saja agar di HTML tinggal panggil /uploads/photos/namafile.png
        history.setFilePath("/" + uploadDir + "/"); 
        history.setFileName(fileName);
        
        history.setFilterUsed(filterUsed != null ? filterUsed : "Normal");

        return photoHistoryRepository.save(history);
    }

    public void deletePhoto(String googleId, Long photoId) throws IOException {
        PhotoHistory photo = photoHistoryRepository.findById(photoId)
                .orElseThrow(() -> new RuntimeException("Foto tidak ditemukan"));

        // Validasi kepemilikan
        if (!photo.getUser().getGoogleId().equals(googleId)) {
            throw new RuntimeException("Anda tidak berhak menghapus foto ini");
        }

        // Hapus file fisik
        String relPath = photo.getFilePath().startsWith("/") ? photo.getFilePath().substring(1) : photo.getFilePath();
        Path filePath = Paths.get(relPath + photo.getFileName());
        try {
            Files.deleteIfExists(filePath);
        } catch (IOException e) {
            System.err.println("Gagal menghapus file fisik: " + e.getMessage());
        }

        // Hapus record database
        photoHistoryRepository.delete(photo);
    }
}