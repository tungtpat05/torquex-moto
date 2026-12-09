package com.company.torquexmoto.repository.chat;

import com.company.torquexmoto.entity.chat.ChatMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    @EntityGraph(attributePaths = {"sender"})
    @Query("""
            SELECT m FROM ChatMessage m
            WHERE m.conversation.id = :conversationId
            ORDER BY m.createdAt DESC, m.id DESC
            """)
    Page<ChatMessage> findConversationMessages(@Param("conversationId") Long conversationId, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE ChatMessage m
               SET m.isRead = true
             WHERE m.conversation.id = :conversationId
               AND m.senderRole <> 'CUSTOMER'
               AND m.isRead = false
            """)
    int markReadForCustomer(@Param("conversationId") Long conversationId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE ChatMessage m
               SET m.isRead = true
             WHERE m.conversation.id = :conversationId
               AND m.senderRole = 'CUSTOMER'
               AND m.isRead = false
            """)
    int markReadForStaff(@Param("conversationId") Long conversationId);
}
