package com.jepretyuk.repository;

import com.jepretyuk.model.PhotoHistory;
import com.jepretyuk.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PhotoHistoryRepository extends JpaRepository<PhotoHistory, Long> {
    List<PhotoHistory> findByUserOrderByCapturedAtDesc(User user);
}