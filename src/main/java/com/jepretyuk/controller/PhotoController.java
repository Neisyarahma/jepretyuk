package com.jepretyuk.controller;

import com.jepretyuk.model.PhotoHistory;
import com.jepretyuk.service.PhotoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/photo")
public class PhotoController {

    @Autowired
    private PhotoService photoService;

    @PostMapping("/save")
    public ResponseEntity<Map<String, Object>> savePhoto(
            @AuthenticationPrincipal OAuth2User principal,
            @RequestParam("frameId") Long frameId,
            @RequestParam("filter") String filter,
            @RequestParam("file") MultipartFile file) {

        Map<String, Object> response = new HashMap<>();

        if (principal == null) {
            response.put("success", false);
            response.put("message", "Unauthorized");
            return ResponseEntity.status(401).body(response);
        }

        try {
            String googleId = principal.getAttribute("sub");
            PhotoHistory history = photoService.savePhoto(googleId, frameId, filter, file);

            response.put("success", true);
            response.put("message", "Foto berhasil disimpan!");
            response.put("photoId", history.getId());
            response.put("filePath", history.getFilePath() + history.getFileName());

            return ResponseEntity.ok(response);

        } catch (IllegalArgumentException e) {
            response.put("success", false);
            response.put("message", e.getMessage());
            return ResponseEntity.status(400).body(response);
        } catch (IOException e) {
            response.put("success", false);
            response.put("message", "Terjadi kesalahan saat menyimpan file: " + e.getMessage());
            return ResponseEntity.status(500).body(response);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Gagal menyimpan foto: " + e.getMessage());
            return ResponseEntity.status(500).body(response);
        }
    }

    @DeleteMapping("/delete/{id}")
    public ResponseEntity<Map<String, Object>> deletePhoto(
            @AuthenticationPrincipal OAuth2User principal,
            @PathVariable("id") Long id) {

        Map<String, Object> response = new HashMap<>();

        if (principal == null) {
            response.put("success", false);
            response.put("message", "Unauthorized");
            return ResponseEntity.status(401).body(response);
        }

        try {
            String googleId = principal.getAttribute("sub");
            photoService.deletePhoto(googleId, id);

            response.put("success", true);
            response.put("message", "Foto berhasil dihapus!");
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Gagal menghapus foto: " + e.getMessage());
            return ResponseEntity.status(500).body(response);
        }
    }
}