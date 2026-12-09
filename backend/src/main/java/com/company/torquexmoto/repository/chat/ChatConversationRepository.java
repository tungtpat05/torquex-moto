package com.company.torquexmoto.repository.chat;

import com.company.torquexmoto.entity.chat.ChatConversation;
import com.company.torquexmoto.entity.common.enums.ConversationStatus;
import com.company.torquexmoto.entity.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Optional;

@Repository
public interface ChatConversationRepository extends JpaRepository<ChatConversation, Long> {

    @EntityGraph(attributePaths = {"customer", "assignedStaff"})
    Optional<ChatConversation> findWithParticipantsById(Long id);

    @EntityGraph(attributePaths = {"customer", "assignedStaff"})
    Optional<ChatConversation> findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(
            Integer customerId,
            Collection<ConversationStatus> statuses
    );

    @EntityGraph(attributePaths = {"customer", "assignedStaff"})
    @Query("""
            SELECT c FROM ChatConversation c
            WHERE c.customer.id = :customerId
            ORDER BY CASE WHEN c.status = com.company.torquexmoto.entity.common.enums.ConversationStatus.CLOSED THEN 1 ELSE 0 END ASC,
                     COALESCE(c.lastMessageAt, c.createdAt) DESC,
                     c.id DESC
            """)
    Page<ChatConversation> findCustomerConversations(@Param("customerId") Integer customerId, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "assignedStaff"})
    @Query("""
            SELECT c FROM ChatConversation c
            WHERE c.status = :status
            ORDER BY COALESCE(c.lastMessageAt, c.createdAt) DESC, c.id DESC
            """)
    Page<ChatConversation> findByStatusOrdered(@Param("status") ConversationStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "assignedStaff"})
    @Query("""
            SELECT c FROM ChatConversation c
            WHERE c.assignedStaff.id = :staffId
              AND c.status = :status
            ORDER BY COALESCE(c.lastMessageAt, c.createdAt) DESC, c.id DESC
            """)
    Page<ChatConversation> findByAssignedStaffAndStatusOrdered(
            @Param("staffId") Integer staffId,
            @Param("status") ConversationStatus status,
            Pageable pageable
    );

    long countByStatus(ConversationStatus status);

    long countByAssignedStaffIdAndStatus(Integer staffId, ConversationStatus status);

    @Query("""
            SELECT COALESCE(SUM(c.staffUnreadCount), 0)
            FROM ChatConversation c
            WHERE c.assignedStaff.id = :staffId
              AND c.status = com.company.torquexmoto.entity.common.enums.ConversationStatus.ACTIVE
            """)
    long sumActiveUnreadForStaff(@Param("staffId") Integer staffId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE ChatConversation c
               SET c.assignedStaff = :staff,
                   c.status = com.company.torquexmoto.entity.common.enums.ConversationStatus.ACTIVE,
                   c.version = c.version + 1,
                   c.updatedAt = :now
             WHERE c.id = :conversationId
               AND c.assignedStaff IS NULL
               AND c.status = com.company.torquexmoto.entity.common.enums.ConversationStatus.WAITING
            """)
    int claimConversation(
            @Param("conversationId") Long conversationId,
            @Param("staff") User staff,
            @Param("now") LocalDateTime now
    );
}
