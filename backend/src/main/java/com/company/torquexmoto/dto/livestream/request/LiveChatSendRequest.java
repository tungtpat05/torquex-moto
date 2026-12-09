package com.company.torquexmoto.dto.livestream.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LiveChatSendRequest {

    @NotBlank(message = "Chat message must not be blank")
    @Size(max = 500, message = "Chat message must not exceed 500 characters")
    private String content;
}
