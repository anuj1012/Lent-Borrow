package com.moneyapp.dto;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class TransactionResponse {
    private Long id;
    private String personName;
    private Double amount;
    private String type;
    private String imageUrl;
    private LocalDateTime createdAt;
}

