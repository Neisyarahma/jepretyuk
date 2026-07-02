package com.jepretyuk.config;

import com.jepretyuk.model.Frame;
import com.jepretyuk.repository.FrameRepository;
import com.jepretyuk.repository.PhotoHistoryRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements CommandLineRunner {

    @Autowired
    private FrameRepository frameRepository;

    @Autowired
    private PhotoHistoryRepository photoHistoryRepository;

    @Override
    public void run(String... args) throws Exception {
        // Clear all extra/stale frames to ensure only the 3 functioning ones remain
        deleteFrameByName("Classic White");
        deleteFrameByName("Vintage Bloom");
        deleteFrameByName("Neon City");
        deleteFrameByName("Polaroid Classic");
        deleteFrameByName("JepretYuk");
        deleteFrameByName("Universe News");

        // Seed only the 3 functioning frames
        seedFrame("Universe News", "/frames/frame_newspaper.png");
        seedFrame("JepretYuk", "/frames/JepretYuk.png");
        seedFrame("Polaroid Classic", "/frames/polaroid.png");
    }

    private void deleteFrameByName(String name) {
        frameRepository.findAll().stream()
                .filter(f -> f.getFrameName().equalsIgnoreCase(name))
                .forEach(f -> {
                    try {
                        // Delete dependent histories to bypass FK constraint
                        photoHistoryRepository.findAll().stream()
                                .filter(p -> p.getFrame().getId().equals(f.getId()))
                                .forEach(p -> photoHistoryRepository.delete(p));
                        
                        frameRepository.delete(f);
                        System.out.println("[Seeder] Successfully deleted old frame: " + name);
                    } catch (Exception e) {
                        System.err.println("[Seeder] Failed to delete old frame " + name + ": " + e.getMessage());
                    }
                });
    }

    private void seedFrame(String name, String path) {
        boolean exists = frameRepository.findAll().stream()
                .anyMatch(f -> f.getFrameName().equalsIgnoreCase(name) || f.getFrameImagePath().equals(path));

        if (!exists) {
            Frame frame = new Frame();
            frame.setFrameName(name);
            frame.setFrameImagePath(path);
            frameRepository.save(frame);
            System.out.println("[Seeder] Successfully seeded frame: " + name);
        } else {
            System.out.println("[Seeder] Frame already exists: " + name);
        }
    }
}
