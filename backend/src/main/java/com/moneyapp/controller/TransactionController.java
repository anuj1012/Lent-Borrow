package com.moneyapp.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyapp.dto.TransactionRequest;
import com.moneyapp.dto.TransactionResponse;
import com.moneyapp.entity.Transaction;
import com.moneyapp.service.TransactionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TransactionController {
    
    private final TransactionService transactionService;
    private final ObjectMapper objectMapper;
    
    @PostMapping
    public ResponseEntity<?> createTransaction(
            @RequestPart("transaction") String transactionJson,
            @RequestPart(value = "image", required = false) MultipartFile imageFile,
            Authentication authentication) {
        try {
            TransactionRequest request = objectMapper.readValue(transactionJson, TransactionRequest.class);
            String username = ((UserDetails) authentication.getPrincipal()).getUsername();
            TransactionResponse response = transactionService.createTransaction(username, request, imageFile);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to create transaction", "message", e.getMessage()));
        }
    }
    
    @GetMapping
    public ResponseEntity<List<TransactionResponse>> getAllTransactions(Authentication authentication) {
        String username = ((UserDetails) authentication.getPrincipal()).getUsername();
        List<TransactionResponse> transactions = transactionService.getAllTransactions(username);
        return ResponseEntity.ok(transactions);
    }
    
    @GetMapping("/type/{type}")
    public ResponseEntity<List<TransactionResponse>> getTransactionsByType(
            @PathVariable String type,
            Authentication authentication) {
        String username = ((UserDetails) authentication.getPrincipal()).getUsername();
        Transaction.TransactionType transactionType = Transaction.TransactionType.valueOf(type.toUpperCase());
        List<TransactionResponse> transactions = transactionService.getTransactionsByType(username, transactionType);
        return ResponseEntity.ok(transactions);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransaction(
            @PathVariable Long id,
            Authentication authentication) {
        String username = ((UserDetails) authentication.getPrincipal()).getUsername();
        transactionService.deleteTransaction(username, id);
        return ResponseEntity.noContent().build();
    }
}