package com.moneyapp.service;

import com.moneyapp.entity.Transaction;
import com.moneyapp.entity.User;
import com.moneyapp.repository.TransactionRepository;
import com.moneyapp.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
public class StatisticsService {
    
    private final RedisTemplate<String, Object> redisTemplate;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    
    private static final String STATISTICS_PREFIX = "user_stats:";
    private static final long CACHE_EXPIRATION_HOURS = 1; // Cache for 1 hour
    
    /**
     * Get user statistics with Redis caching
     */
    public Map<String, Object> getUserStatistics(String username) {
        String cacheKey = STATISTICS_PREFIX + username;
        
        // Try to get from Redis cache first
        Map<String, Object> cachedStats = getCachedStatistics(cacheKey);
        if (cachedStats != null) {
            return cachedStats;
        }
        
        // If not in cache, calculate statistics
        Map<String, Object> stats = calculateUserStatistics(username);
        
        // Cache the results
        cacheStatistics(cacheKey, stats);
        
        return stats;
    }
    
    /**
     * Get cached statistics from Redis
     */
    @SuppressWarnings("unchecked")
    private Map<String, Object> getCachedStatistics(String key) {
        try {
            Map<Object, Object> cached = redisTemplate.opsForHash().entries(key);
            if (!cached.isEmpty()) {
                Map<String, Object> result = new HashMap<>();
                for (Map.Entry<Object, Object> entry : cached.entrySet()) {
                    result.put((String) entry.getKey(), entry.getValue());
                }
                return result;
            }
        } catch (Exception e) {
            // Log error but don't fail the operation
            System.err.println("Error getting cached statistics from Redis: " + e.getMessage());
        }
        return null;
    }
    
    /**
     * Cache statistics in Redis
     */
    private void cacheStatistics(String key, Map<String, Object> stats) {
        try {
            redisTemplate.opsForHash().putAll(key, stats);
            redisTemplate.expire(key, CACHE_EXPIRATION_HOURS, TimeUnit.HOURS);
        } catch (Exception e) {
            // Log error but don't fail the operation
            System.err.println("Error caching statistics in Redis: " + e.getMessage());
        }
    }
    
    /**
     * Calculate user statistics from database
     */
    private Map<String, Object> calculateUserStatistics(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        List<Transaction> transactions = transactionRepository.findByUserOrderByCreatedAtDesc(user);
        
        Map<String, Object> stats = new HashMap<>();
        
        // Basic counts
        long totalTransactions = transactions.size();
        long lentCount = transactions.stream()
                .filter(t -> t.getType() == Transaction.TransactionType.LENT)
                .count();
        long borrowedCount = transactions.stream()
                .filter(t -> t.getType() == Transaction.TransactionType.BORROWED)
                .count();
        
        // Amount calculations
        Double totalAmount = transactions.stream()
                .mapToDouble(Transaction::getAmount)
                .sum();
        
        Double lentAmount = transactions.stream()
                .filter(t -> t.getType() == Transaction.TransactionType.LENT)
                .mapToDouble(Transaction::getAmount)
                .sum();
        
        Double borrowedAmount = transactions.stream()
                .filter(t -> t.getType() == Transaction.TransactionType.BORROWED)
                .mapToDouble(Transaction::getAmount)
                .sum();
        
        // Recent activity (last 30 days)
        LocalDate thirtyDaysAgo = LocalDate.now().minusDays(30);
        Date thirtyDaysAgoDate = Date.from(thirtyDaysAgo.atStartOfDay(ZoneId.systemDefault()).toInstant());
        
        long recentTransactions = transactions.stream()
                .filter(t -> t.getCreatedAt().isAfter(thirtyDaysAgo.atStartOfDay(ZoneId.systemDefault()).toLocalDateTime()))
                .count();
        
        Double recentAmount = transactions.stream()
                .filter(t -> t.getCreatedAt().isAfter(thirtyDaysAgo.atStartOfDay(ZoneId.systemDefault()).toLocalDateTime()))
                .mapToDouble(Transaction::getAmount)
                .sum();
        
        // Populate statistics map
        stats.put("totalTransactions", totalTransactions);
        stats.put("lentCount", lentCount);
        stats.put("borrowedCount", borrowedCount);
        stats.put("totalAmount", totalAmount);
        stats.put("lentAmount", lentAmount);
        stats.put("borrowedAmount", borrowedAmount);
        stats.put("recentTransactions", recentTransactions);
        stats.put("recentAmount", recentAmount);
        stats.put("netBalance", lentAmount - borrowedAmount);
        stats.put("lastUpdated", new Date());
        
        return stats;
    }
    
    /**
     * Invalidate cache for a user (call when transactions are added/modified/deleted)
     */
    public void invalidateUserCache(String username) {
        String cacheKey = STATISTICS_PREFIX + username;
        try {
            redisTemplate.delete(cacheKey);
        } catch (Exception e) {
            System.err.println("Error invalidating Redis cache: " + e.getMessage());
        }
    }
}