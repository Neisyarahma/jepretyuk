package com.jepretyuk.controller;

import com.jepretyuk.model.Frame;
import com.jepretyuk.repository.FrameRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@Controller
public class HomeController {

    @Autowired
    private FrameRepository frameRepository;

    @GetMapping("/")
    public String home(@AuthenticationPrincipal OAuth2User principal, Model model) {
        List<Frame> frames = frameRepository.findAll().stream()
                .filter(f -> !f.getFrameName().equalsIgnoreCase("Classic White")
                        && !f.getFrameName().equalsIgnoreCase("Vintage Bloom")
                        && !f.getFrameName().equalsIgnoreCase("Neon City"))
                .toList();
        model.addAttribute("frames", frames);
        model.addAttribute("previewFrames", frames.stream().limit(2).toList());

        if (principal != null) {
            model.addAttribute("userName", principal.getAttribute("name"));
            model.addAttribute("userEmail", principal.getAttribute("email"));
            model.addAttribute("userPicture", principal.getAttribute("picture"));
            model.addAttribute("isLoggedIn", true);
        } else {
            model.addAttribute("isLoggedIn", false);
        }
        return "index";
    }

    @GetMapping("/about")
    public String about(@AuthenticationPrincipal OAuth2User principal, Model model) {
        if (principal != null) {
            model.addAttribute("userName", principal.getAttribute("name"));
            model.addAttribute("userPicture", principal.getAttribute("picture"));
            model.addAttribute("isLoggedIn", true);
        } else {
            model.addAttribute("isLoggedIn", false);
        }
        return "about";
    }

    @GetMapping("/contact")
    public String contact(@AuthenticationPrincipal OAuth2User principal, Model model) {
        if (principal != null) {
            model.addAttribute("userName", principal.getAttribute("name"));
            model.addAttribute("userPicture", principal.getAttribute("picture"));
            model.addAttribute("isLoggedIn", true);
        } else {
            model.addAttribute("isLoggedIn", false);
        }
        return "contact";
    }
}