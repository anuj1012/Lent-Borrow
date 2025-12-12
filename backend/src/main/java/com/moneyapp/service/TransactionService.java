package com.moneyapp.service;

import com.moneyapp.dto.TransactionRequest;
import com.moneyapp.dto.TransactionResponse;
import com.moneyapp.entity.Transaction;
import com.moneyapp.entity.User;
import com.moneyapp.repository.TransactionRepository;
import com.moneyapp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TransactionService {
    
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final MinIOService minIOService;
    private final StatisticsService statisticsService;
    
    @Transactional
    public TransactionResponse createTransaction(String username, TransactionRequest request, MultipartFile imageFile) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        Transaction transaction = new Transaction();
        transaction.setPersonName(request.getPersonName());
        transaction.setAmount(request.getAmount());
        transaction.setType(request.getType());
        transaction.setUser(user);
        
        if (imageFile != null && !imageFile.isEmpty()) {
            try {
                String imageUrl = minIOService.uploadFile(imageFile);
                transaction.setImageUrl(imageUrl);
            } catch (Exception e) {
                // Log error but don't fail the transaction if image upload fails
                // You can choose to either skip image or fail the whole transaction
                // For now, we'll skip the image and continue
                System.err.println("Warning: Failed to upload image: " + e.getMessage());
                // Uncomment the line below if you want to fail the transaction when image upload fails
                // throw new RuntimeException("Failed to upload image: " + e.getMessage(), e);
            }
        }
        
        transaction = transactionRepository.save(transaction);
        
        // Invalidate statistics cache
        statisticsService.invalidateUserCache(username);
        
        return mapToResponse(transaction);
    }
    
    public List<TransactionResponse> getAllTransactions(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        return transactionRepository.findByUserOrderByCreatedAtDesc(user)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }
    
    public List<TransactionResponse> getTransactionsByType(String username, Transaction.TransactionType type) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        return transactionRepository.findByUserAndTypeOrderByCreatedAtDesc(user, type)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }
    
    @Transactional
    public void deleteTransaction(String username, Long transactionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        Transaction transaction = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new RuntimeException("Transaction not found"));
        
        if (!transaction.getUser().getId().equals(user.getId())) {
            throw new RuntimeException("Unauthorized to delete this transaction");
        }
        
        transactionRepository.delete(transaction);
        
        // Invalidate statistics cache
        statisticsService.invalidateUserCache(username);
    }
    
    private TransactionResponse mapToResponse(Transaction transaction) {
        TransactionResponse response = new TransactionResponse();
        response.setId(transaction.getId());
        response.setPersonName(transaction.getPersonName());
        response.setAmount(transaction.getAmount());
        response.setType(transaction.getType().name());
        response.setImageUrl(transaction.getImageUrl());
        response.setCreatedAt(transaction.getCreatedAt());
        return response;
    }
}