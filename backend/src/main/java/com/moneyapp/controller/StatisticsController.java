package com.moneyapp.controller;

import com.moneyapp.service.StatisticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/statistics")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class StatisticsController {
    
    private final StatisticsService statisticsService;
    
    @GetMapping
    public ResponseEntity<Map<String, Object>> getUserStatistics(Authentication authentication) {
        try {
            String username = ((UserDetails) authentication.getPrincipal()).getUsername();
            Map<String, Object> statistics = statisticsService.getUserStatistics(username);
            return ResponseEntity.ok(statistics);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(
                Map.of("error", "Failed to retrieve statistics", "message", e.getMessage())
            );
        }
    }
}