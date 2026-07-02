package com.jepretyuk.controller;

import com.jepretyuk.model.PhotoHistory;
import com.jepretyuk.model.User;
import com.jepretyuk.repository.PhotoHistoryRepository;
import com.jepretyuk.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Controller; // Pakai @Controller biasa, bukan @RestController
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@Controller
public class GalleryController {

    @Autowired
    private PhotoHistoryRepository photoHistoryRepository;

    @Autowired
    private UserRepository userRepository;

    @GetMapping("/gallery")
    public String viewGallery(Model model, @AuthenticationPrincipal OAuth2User principal) {
        if (principal == null) return "redirect:/";

        String googleId = principal.getAttribute("sub");
        User user = userRepository.findByGoogleId(googleId).orElse(null);

        if (user != null) {
            // Ambil data foto urut terbaru
            List<PhotoHistory> photos = photoHistoryRepository.findByUserOrderByCapturedAtDesc(user);
            
            model.addAttribute("userPhotos", photos);
            model.addAttribute("isLoggedIn", true);
            model.addAttribute("userName", user.getUsername());
            model.addAttribute("userPicture", user.getAvatarUrl());
        }

        return "gallery"; // Ini akan memanggil file gallery.html
    }
}