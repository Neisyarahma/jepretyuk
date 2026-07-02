package com.jepretyuk.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "photo_history")
public class PhotoHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Relasi ke User
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // Relasi ke Frame
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "frame_id", nullable = false)
    private Frame frame;

    // Kita bagi dua kolom agar lebih fleksibel
    @Column(name = "file_path", nullable = false, length = 500)
    private String filePath; // Contoh: "/uploads/photos/2026/06/"

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName; // Contoh: "a1b2-c3d4-unik.png"

    @Column(name = "filter_used", nullable = false, length = 50)
    private String filterUsed = "Normal";

    @Column(name = "captured_at", nullable = false, updatable = false)
    private LocalDateTime capturedAt;

    @PrePersist
    protected void onCreate() {
        this.capturedAt = LocalDateTime.now();
    }
}