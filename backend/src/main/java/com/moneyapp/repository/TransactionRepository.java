package com.moneyapp.repository;

import com.moneyapp.entity.Transaction;
import com.moneyapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    List<Transaction> findByUserOrderByCreatedAtDesc(User user);
    List<Transaction> findByUserAndTypeOrderByCreatedAtDesc(User user, Transaction.TransactionType type);
}

